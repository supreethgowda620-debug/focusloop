-- =============================================================================
-- FocusLoop — Full Automation Pipeline Migration
-- =============================================================================
-- Upgrades `ingest_wellbeing_sync` so EVERY automatic sync from Windows PC or
-- Android Digital Wellbeing automatically powers ALL FocusLoop modules:
--   1. screen_time_records  (deduplicated per date + source)
--   2. distraction_records  (auto-detected from leisure apps >= 10 min)
--   3. focus_sessions       (auto-tracked from Academic/Productivity apps >= 10 min)
--   4. user_progress        (auto-updated total XP, level, focus minutes, streak)
--
-- ZERO manual entry required. ZERO duplicate rows on repeated syncs.
-- Run once in Supabase SQL Editor:
--   https://supabase.com/dashboard/project/tvxwlgavexrqtnryeojy/sql/new
-- =============================================================================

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
  v_date date := coalesce(p_record_date, current_date);
  v_item jsonb;
  v_app text;
  v_cat text;
  v_mins integer;
  v_sev integer;
  v_trigger text;
  v_count integer := 0;
  v_dist_count integer := 0;
  v_sess_count integer := 0;
  v_tag text;
  v_total_focus_mins integer := 0;
  v_completed_sessions integer := 0;
  v_total_distractions integer := 0;
  v_total_screen_logs integer := 0;
  v_total_recoveries integer := 0;
  v_xp integer := 0;
  v_level integer := 1;
  v_best_sess integer := 0;
  v_streak integer := 0;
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

  v_tag := '[auto:' || v_source || ':' || v_date::text || ']';

  -- 1. Replace today's rows for THIS source cleanly (zero duplicates)
  delete from public.screen_time_records
  where user_id = v_user_id
    and record_date = v_date
    and source = v_source;

  delete from public.distraction_records
  where user_id = v_user_id
    and notes like (v_tag || '%');

  delete from public.focus_sessions
  where user_id = v_user_id
    and notes like (v_tag || '%');

  -- 2. Ingest every app and automatically derive distractions + focus sessions
  for v_item in select * from jsonb_array_elements(coalesce(p_apps, '[]'::jsonb))
  loop
    v_app := left(trim(coalesce(v_item ->> 'app_name', '')), 60);
    v_mins := greatest(1, least(1440, coalesce((v_item ->> 'duration_minutes')::integer, 0)));
    v_cat := case
      when (v_item ->> 'category') in ('Social Media', 'Messaging', 'Entertainment', 'Gaming', 'Productivity', 'Academic', 'Others')
        then (v_item ->> 'category')
      else 'Others'
    end;

    if v_app <> '' and v_mins >= 1 then
      -- 2a. Screen Time record
      insert into public.screen_time_records (
        user_id, record_date, app_name, category, duration_minutes, notes, source, is_demo
      ) values (
        v_user_id,
        v_date,
        v_app,
        v_cat,
        v_mins,
        left(coalesce(v_item ->> 'notes', 'Auto-synced from ' || v_source), 300),
        v_source,
        false
      );
      v_count := v_count + 1;

      -- 2b. Auto-detect Distraction when non-academic distracting app >= 10 minutes
      if v_cat in ('Social Media', 'Messaging', 'Entertainment', 'Gaming') and v_mins >= 10 then
        v_sev := case
          when v_mins >= 60 then 5
          when v_mins >= 35 then 4
          when v_mins >= 20 then 3
          else 2
        end;
        v_trigger := case
          when v_cat = 'Messaging' then 'Notification'
          when v_cat = 'Social Media' then 'Habit/Boredom'
          when v_cat = 'Entertainment' then 'Curiosity'
          else 'Other'
        end;

        insert into public.distraction_records (
          user_id, category, reason, trigger_source, duration_minutes, severity, occurred_at, notes, is_demo
        ) values (
          v_user_id,
          v_cat,
          'Auto-detected: ' || v_mins || 'm on ' || v_app,
          v_trigger,
          v_mins,
          v_sev,
          now(),
          v_tag || ' Captured automatically from ' || replace(v_source, '_', ' '),
          false
        );
        v_dist_count := v_dist_count + 1;
      end if;

      -- 2c. Auto-track Focus Session when Academic / Productivity app >= 10 minutes
      if v_cat in ('Academic', 'Productivity') and v_mins >= 10 then
        insert into public.focus_sessions (
          user_id, subject, task_label, mode, planned_minutes, actual_minutes, status, interruptions_count, started_at, ended_at, notes, is_demo
        ) values (
          v_user_id,
          v_app,
          'Auto-tracked ' || lower(v_cat) || ' focus',
          'focus',
          v_mins,
          v_mins,
          'completed',
          0,
          now() - make_interval(mins => v_mins),
          now(),
          v_tag || ' Recorded automatically from ' || replace(v_source, '_', ' '),
          false
        );
        v_sess_count := v_sess_count + 1;
      end if;
    end if;
  end loop;

  -- 3. Auto-recompute user_progress (XP, Level, Total Focus, Best Session, Streak)
  select
    coalesce(sum(actual_minutes), 0),
    count(*) filter (where status = 'completed'),
    coalesce(max(actual_minutes), 0)
  into v_total_focus_mins, v_completed_sessions, v_best_sess
  from public.focus_sessions
  where user_id = v_user_id and mode = 'focus' and status <> 'cancelled';

  select count(*) into v_total_distractions
  from public.distraction_records
  where user_id = v_user_id;

  select count(*) into v_total_screen_logs
  from public.screen_time_records
  where user_id = v_user_id;

  select count(*) into v_total_recoveries
  from public.recovery_outcomes
  where user_id = v_user_id and status = 'completed';

  select count(distinct (started_at at time zone 'UTC')::date) into v_streak
  from public.focus_sessions
  where user_id = v_user_id
    and mode = 'focus'
    and status <> 'cancelled'
    and (started_at at time zone 'UTC')::date >= current_date - 6;

  v_xp := (v_completed_sessions * 25) + (v_total_recoveries * 20) + (v_total_distractions * 8) + (v_total_screen_logs * 5);
  v_level := floor(greatest(0, v_xp) / 250) + 1;

  insert into public.user_progress (
    user_id, total_xp, level, current_streak, longest_streak, last_active_date,
    total_focus_minutes, total_recoveries, personal_best_session_minutes, personal_best_daily_minutes
  ) values (
    v_user_id, v_xp, v_level, v_streak, greatest(v_streak, 0), v_date,
    v_total_focus_mins, v_total_recoveries, v_best_sess, v_total_focus_mins
  )
  on conflict (user_id) do update set
    total_xp = excluded.total_xp,
    level = excluded.level,
    current_streak = excluded.current_streak,
    longest_streak = greatest(public.user_progress.longest_streak, excluded.current_streak),
    last_active_date = excluded.last_active_date,
    total_focus_minutes = excluded.total_focus_minutes,
    total_recoveries = excluded.total_recoveries,
    personal_best_session_minutes = greatest(public.user_progress.personal_best_session_minutes, excluded.personal_best_session_minutes),
    personal_best_daily_minutes = greatest(public.user_progress.personal_best_daily_minutes, excluded.personal_best_daily_minutes);

  return jsonb_build_object(
    'ok', true,
    'synced_count', v_count,
    'auto_distractions', v_dist_count,
    'auto_focus_sessions', v_sess_count,
    'source', v_source,
    'date', v_date
  );
end;
$$;

grant execute on function public.ingest_wellbeing_sync(text, date, text, jsonb) to anon, authenticated;
