-- =============================================================================
-- FocusLoop — Automatic Digital Wellbeing & Device Sync Migration
-- =============================================================================
-- Run this once in Supabase SQL Editor:
--   https://supabase.com/dashboard/project/tvxwlgavexrqtnryeojy/sql/new
--
-- Enables secure, zero-manual-entry screen-time syncing from:
--   1. Native Android Companion App (UsageStatsManager / Digital Wellbeing)
--   2. MacroDroid / Tasker automated webhooks
--   3. Windows Live Collector script (cloud mode)
--
-- Security: Uses a per-user random sync_token + SECURITY DEFINER RPC.
-- NO service_role key is ever exposed in frontend, Vercel, or Android APK.
-- =============================================================================

-- 1. Per-user secret sync token on profiles
alter table public.profiles
  add column if not exists sync_token text unique default encode(gen_random_bytes(24), 'hex');

update public.profiles
  set sync_token = encode(gen_random_bytes(24), 'hex')
  where sync_token is null;

-- 2. Track record source on screen_time_records
alter table public.screen_time_records
  add column if not exists source text not null default 'manual';

-- 3. Allow signed-in user to rotate their own sync token
create or replace function public.regenerate_sync_token()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := encode(gen_random_bytes(24), 'hex');
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  update public.profiles
    set sync_token = v_token
    where id = auth.uid();

  return v_token;
end;
$$;

grant execute on function public.regenerate_sync_token() to authenticated;

-- 4. Secure ingestion RPC called by POST /api/wellbeing-sync
--    Accepts p_apps as JSON array:
--    [{"app_name":"Instagram","category":"Social Media","duration_minutes":42,"notes":"..."}]
create or replace function public.ingest_wellbeing_sync(
  p_sync_token text,
  p_record_date date,
  p_source text,
  p_apps jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_source text;
  v_item jsonb;
  v_count integer := 0;
  v_mins integer;
  v_cat text;
begin
  if p_sync_token is null or length(trim(p_sync_token)) < 24 then
    return jsonb_build_object('ok', false, 'error', 'Invalid sync token');
  end if;

  select id into v_user_id
  from public.profiles
  where sync_token = trim(p_sync_token)
  limit 1;

  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'Sync token not recognized');
  end if;

  v_source := case
    when p_source in ('android_wellbeing', 'windows_collector', 'webhook') then p_source
    else 'webhook'
  end;

  -- Replace previous rows from the SAME source & date so repeated 15m syncs never double-count
  delete from public.screen_time_records
  where user_id = v_user_id
    and record_date = coalesce(p_record_date, current_date)
    and source = v_source;

  for v_item in select * from jsonb_array_elements(coalesce(p_apps, '[]'::jsonb))
  loop
    v_mins := greatest(1, least(1440, coalesce((v_item ->> 'duration_minutes')::integer, 0)));
    v_cat := case
      when (v_item ->> 'category') in ('Social Media', 'Messaging', 'Entertainment', 'Gaming', 'Productivity', 'Academic', 'Others')
        then (v_item ->> 'category')
      else 'Others'
    end;

    if coalesce(trim(v_item ->> 'app_name'), '') <> '' and v_mins >= 1 then
      insert into public.screen_time_records (
        user_id, record_date, app_name, category, duration_minutes, notes, source, is_demo
      ) values (
        v_user_id,
        coalesce(p_record_date, current_date),
        left(trim(v_item ->> 'app_name'), 60),
        v_cat,
        v_mins,
        left(coalesce(v_item ->> 'notes', 'Auto-synced from ' || v_source), 300),
        v_source,
        false
      );
      v_count := v_count + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'synced_count', v_count, 'source', v_source, 'date', coalesce(p_record_date, current_date));
end;
$$;

grant execute on function public.ingest_wellbeing_sync(text, date, text, jsonb) to anon, authenticated;
