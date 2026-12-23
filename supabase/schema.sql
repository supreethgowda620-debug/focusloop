-- =============================================================================
-- FocusLoop — PostgreSQL / Supabase Database Schema
-- Intelligent Student Focus & Digital Distraction Recovery Platform
-- =============================================================================
-- Run this script once in the Supabase SQL Editor to create all tables,
-- indexes, triggers, Row Level Security (RLS) policies, and catalog seeds.
-- =============================================================================

-- Enable UUID extension if not already enabled
create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. PROFILES (extends auth.users)
-- =============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default 'Student',
  avatar_url text,
  academic_focus text default 'Computer Science',
  study_goal_minutes integer not null default 120 check (study_goal_minutes between 15 and 720),
  daily_screen_limit_minutes integer not null default 240 check (daily_screen_limit_minutes between 30 and 960),
  preferred_focus_minutes integer not null default 25 check (preferred_focus_minutes between 5 and 120),
  preferred_break_minutes integer not null default 5 check (preferred_break_minutes between 1 and 30),
  timezone text not null default 'UTC',
  sound_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-create profile and user_progress on new user registration
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'Student'), '@', 1))
  )
  on conflict (id) do nothing;

  insert into public.user_progress (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Updated_at helper trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 2. FOCUS SESSIONS
-- =============================================================================
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null default 'General Study',
  task_label text,
  mode text not null default 'focus' check (mode in ('focus', 'break', 'long_break')),
  planned_minutes integer not null check (planned_minutes between 1 and 180),
  actual_minutes integer not null default 0 check (actual_minutes between 0 and 300),
  status text not null default 'completed' check (status in ('completed', 'interrupted', 'cancelled')),
  interruptions_count integer not null default 0 check (interruptions_count >= 0),
  started_at timestamptz not null default now(),
  ended_at timestamptz not null default now(),
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_focus_sessions_user_started
  on public.focus_sessions (user_id, started_at desc);
create index if not exists idx_focus_sessions_user_status
  on public.focus_sessions (user_id, status);

-- =============================================================================
-- 3. SCREEN-TIME RECORDS
-- =============================================================================
create table if not exists public.screen_time_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_date date not null default current_date,
  app_name text not null,
  category text not null check (category in ('Social Media', 'Messaging', 'Entertainment', 'Gaming', 'Productivity', 'Academic', 'Others')),
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_screen_time_user_date
  on public.screen_time_records (user_id, record_date desc);
create index if not exists idx_screen_time_user_category
  on public.screen_time_records (user_id, category);

-- =============================================================================
-- 4. DISTRACTION RECORDS
-- =============================================================================
create table if not exists public.distraction_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.focus_sessions(id) on delete set null,
  category text not null check (category in ('Social Media', 'Messaging', 'Entertainment', 'Gaming', 'Academic Drift', 'Environment', 'Others')),
  reason text not null,
  trigger_source text not null default 'Habit/Boredom' check (trigger_source in ('Notification', 'Habit/Boredom', 'Peer/Message', 'Fatigue', 'Stress/Overwhelm', 'Environment', 'Curiosity', 'Other')),
  duration_minutes integer not null default 5 check (duration_minutes between 1 and 480),
  severity integer not null default 3 check (severity between 1 and 5),
  occurred_at timestamptz not null default now(),
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_distractions_user_occurred
  on public.distraction_records (user_id, occurred_at desc);
create index if not exists idx_distractions_user_category
  on public.distraction_records (user_id, category);
create index if not exists idx_distractions_session
  on public.distraction_records (session_id);

-- =============================================================================
-- 5. RECOVERY ACTIVITIES (shared read-only catalog)
-- =============================================================================
create table if not exists public.recovery_activities (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null,
  activity_type text not null check (activity_type in ('breathing', 'micro_break', 'task_split', 'environment', 'movement', 'digital_reset')),
  target_categories text[] not null default '{}',
  target_triggers text[] not null default '{}',
  duration_minutes integer not null check (duration_minutes between 1 and 20),
  energy_level text not null default 'calm' check (energy_level in ('calm', 'energizing', 'grounding')),
  instructions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 6. RECOVERY OUTCOMES
-- =============================================================================
create table if not exists public.recovery_outcomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  distraction_id uuid references public.distraction_records(id) on delete set null,
  activity_id uuid references public.recovery_activities(id) on delete set null,
  session_id uuid references public.focus_sessions(id) on delete set null,
  reason_summary text not null,
  recommended_action text not null,
  status text not null default 'completed' check (status in ('started', 'completed', 'skipped')),
  resumed_focus boolean not null default false,
  effectiveness_rating integer check (effectiveness_rating between 1 and 5),
  recovery_seconds integer not null default 60 check (recovery_seconds between 0 and 3600),
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_recovery_outcomes_user_created
  on public.recovery_outcomes (user_id, created_at desc);

-- =============================================================================
-- 7. CHALLENGES & USER CHALLENGES (Focus Quest)
-- =============================================================================
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null,
  scope text not null check (scope in ('daily', 'weekly')),
  metric_type text not null check (metric_type in ('focus_sessions', 'focus_minutes', 'recoveries', 'distraction_logs', 'screen_time_logs', 'streak_days', 'completed_rate')),
  target_value integer not null check (target_value > 0),
  xp_reward integer not null default 50 check (xp_reward > 0),
  icon text not null default 'target',
  accent_color text not null default 'cyan'
);

create table if not exists public.user_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  period_key text not null,
  current_progress integer not null default 0,
  target_value integer not null,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, challenge_id, period_key)
);

create index if not exists idx_user_challenges_user_period
  on public.user_challenges (user_id, period_key);

-- =============================================================================
-- 8. ACHIEVEMENTS & USER ACHIEVEMENTS (Focus Quest)
-- =============================================================================
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null,
  category text not null check (category in ('consistency', 'recovery', 'awareness', 'milestone')),
  requirement_type text not null,
  requirement_value integer not null check (requirement_value > 0),
  xp_reward integer not null default 100,
  icon text not null default 'award',
  rarity text not null default 'common' check (rarity in ('common', 'rare', 'epic'))
);

create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create index if not exists idx_user_achievements_user
  on public.user_achievements (user_id);

-- =============================================================================
-- 9. USER PROGRESS
-- =============================================================================
create table if not exists public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total_xp integer not null default 0 check (total_xp >= 0),
  level integer not null default 1 check (level >= 1),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_active_date date,
  total_focus_minutes integer not null default 0 check (total_focus_minutes >= 0),
  total_recoveries integer not null default 0 check (total_recoveries >= 0),
  personal_best_session_minutes integer not null default 0 check (personal_best_session_minutes >= 0),
  personal_best_daily_minutes integer not null default 0 check (personal_best_daily_minutes >= 0),
  updated_at timestamptz not null default now()
);

drop trigger if exists user_progress_set_updated_at on public.user_progress;
create trigger user_progress_set_updated_at
  before update on public.user_progress
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.screen_time_records enable row level security;
alter table public.distraction_records enable row level security;
alter table public.recovery_activities enable row level security;
alter table public.recovery_outcomes enable row level security;
alter table public.challenges enable row level security;
alter table public.user_challenges enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.user_progress enable row level security;

-- Profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Focus Sessions
drop policy if exists "focus_sessions_all_own" on public.focus_sessions;
create policy "focus_sessions_all_own" on public.focus_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Screen Time Records
drop policy if exists "screen_time_all_own" on public.screen_time_records;
create policy "screen_time_all_own" on public.screen_time_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Distraction Records
drop policy if exists "distractions_all_own" on public.distraction_records;
create policy "distractions_all_own" on public.distraction_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Recovery Activities (read-only catalog)
drop policy if exists "recovery_activities_read" on public.recovery_activities;
create policy "recovery_activities_read" on public.recovery_activities
  for select using (true);

-- Recovery Outcomes
drop policy if exists "recovery_outcomes_all_own" on public.recovery_outcomes;
create policy "recovery_outcomes_all_own" on public.recovery_outcomes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Challenges (read-only catalog)
drop policy if exists "challenges_read" on public.challenges;
create policy "challenges_read" on public.challenges
  for select using (true);

-- User Challenges
drop policy if exists "user_challenges_all_own" on public.user_challenges;
create policy "user_challenges_all_own" on public.user_challenges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Achievements (read-only catalog)
drop policy if exists "achievements_read" on public.achievements;
create policy "achievements_read" on public.achievements
  for select using (true);

-- User Achievements
drop policy if exists "user_achievements_all_own" on public.user_achievements;
create policy "user_achievements_all_own" on public.user_achievements
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- User Progress
drop policy if exists "user_progress_all_own" on public.user_progress;
create policy "user_progress_all_own" on public.user_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Explicit role grants (required on newer Supabase projects alongside RLS)
grant usage on schema public to anon, authenticated;
grant select on public.recovery_activities, public.challenges, public.achievements to anon, authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.focus_sessions,
  public.screen_time_records,
  public.distraction_records,
  public.recovery_outcomes,
  public.user_challenges,
  public.user_achievements,
  public.user_progress
to authenticated;

-- =============================================================================
-- 11. CATALOG SEEDS (idempotent)
-- =============================================================================
insert into public.recovery_activities (slug, title, description, activity_type, target_categories, target_triggers, duration_minutes, energy_level, instructions)
values
  ('box-breathing-reset', 'Box Breathing Reset', 'A 4-4-4-4 paced breathing cycle that down-regulates dopamine craving and resets attention after feed scrolling.', 'breathing', array['Social Media', 'Messaging', 'Entertainment'], array['Notification', 'Habit/Boredom', 'Stress/Overwhelm'], 2, 'calm', '["Inhale slowly through your nose for 4 seconds.", "Hold gently for 4 seconds.", "Exhale completely for 4 seconds.", "Hold empty for 4 seconds. Repeat 6 cycles."]'::jsonb),
  ('micro-task-splitter', '2-Minute Micro-Task Split', 'Breaks a heavy or intimidating assignment into a single tiny starter step you can finish in 120 seconds.', 'task_split', array['Academic Drift', 'Others', 'Social Media'], array['Stress/Overwhelm', 'Habit/Boredom'], 2, 'grounding', '["Write the exact topic you stalled on.", "Shrink it to ONE concrete action (e.g., open doc & write 2 lines).", "Commit to a 10-minute ignition sprint only."]'::jsonb),
  ('digital-friction-lock', 'Digital Friction Sweep', 'Adds a 10-second physical barrier between you and the tempting app so autopilot opening stops.', 'digital_reset', array['Social Media', 'Gaming', 'Entertainment'], array['Notification', 'Habit/Boredom', 'Curiosity'], 3, 'grounding', '["Close every non-study browser tab immediately.", "Enable Do Not Disturb for the next 30 minutes.", "Place your phone face-down outside arm''s reach."]'::jsonb),
  ('eye-and-posture-reset', '20-20-20 Eyes & Stretch', 'Relieves screen fatigue and physical tension that quietly push students toward passive video scrolling.', 'movement', array['Entertainment', 'Gaming', 'Others'], array['Fatigue', 'Environment'], 3, 'energizing', '["Stand up and roll your shoulders back 5 times.", "Look at an object at least 20 feet away for 20 seconds.", "Drink a full glass of water before sitting down."]'::jsonb),
  ('notification-batch-note', 'Parking Lot Capture', 'Writes down the message or curiosity pulling at your mind so you can safely handle it after your focus block.', 'environment', array['Messaging', 'Others'], array['Peer/Message', 'Notification', 'Curiosity'], 1, 'calm', '["Write the pending reply or thought in one line.", "Schedule a reply window at your next scheduled break.", "Return to your current study block guilt-free."]'::jsonb),
  ('energize-breath-4-7-8', '4-7-8 Evening Wind-Down', 'Calms racing late-night thoughts and transitions your brain out of restless multitasking.', 'breathing', array['Entertainment', 'Social Media', 'Academic Drift'], array['Stress/Overwhelm', 'Fatigue'], 3, 'calm', '["Inhale quietly through your nose for 4 seconds.", "Hold your breath comfortably for 7 seconds.", "Exhale with a soft whoosh for 8 seconds.", "Repeat 4 rounds, softening your jaw and shoulders."]'::jsonb)
on conflict (slug) do update set
  title = excluded.title,
  description = excluded.description,
  instructions = excluded.instructions,
  target_categories = excluded.target_categories,
  target_triggers = excluded.target_triggers;

insert into public.challenges (slug, title, description, scope, metric_type, target_value, xp_reward, icon, accent_color)
values
  ('daily-two-sprints', 'Steady Start', 'Complete 2 focused study sessions today — consistency beats marathons.', 'daily', 'focus_sessions', 2, 60, 'timer', 'cyan'),
  ('daily-log-awareness', 'Pattern Spotter', 'Log at least 1 distraction reason today to train self-awareness.', 'daily', 'distraction_logs', 1, 40, 'notebook', 'magenta'),
  ('daily-quick-rescue', 'Bounce Back', 'Finish 1 Instant Focus Rescue flow and return to studying.', 'daily', 'recoveries', 1, 55, 'heart-pulse', 'emerald'),
  ('daily-screen-checkin', 'Usage Check-In', 'Record your daily screen time for at least 1 app category.', 'daily', 'screen_time_logs', 1, 35, 'smartphone', 'amber'),
  ('weekly-ten-sessions', 'Rhythm Builder', 'Complete 10 focus sessions this week across at least a few days.', 'weekly', 'focus_sessions', 10, 220, 'flame', 'cyan'),
  ('weekly-three-hours', 'Sustainable Momentum', 'Accumulate 180 focused minutes this week without burnout.', 'weekly', 'focus_minutes', 180, 250, 'clock', 'magenta'),
  ('weekly-four-rescues', 'Recovery Specialist', 'Successfully complete 4 focus recovery resets this week.', 'weekly', 'recoveries', 4, 200, 'shield-check', 'emerald'),
  ('weekly-five-days', 'Five-Day Anchor', 'Maintain a 5-day active focus streak.', 'weekly', 'streak_days', 5, 300, 'trophy', 'amber')
on conflict (slug) do update set
  title = excluded.title,
  description = excluded.description,
  target_value = excluded.target_value,
  xp_reward = excluded.xp_reward;

insert into public.achievements (slug, title, description, category, requirement_type, requirement_value, xp_reward, icon, rarity)
values
  ('first-session', 'First Signal', 'Complete your very first focus session in FocusLoop.', 'milestone', 'focus_sessions', 1, 50, 'zap', 'common'),
  ('first-recovery', 'Reset Initiated', 'Complete your first guided recovery activity.', 'recovery', 'recoveries', 1, 60, 'refresh-cw', 'common'),
  ('aware-mind', 'Root Cause Detective', 'Log 5 distraction entries with clear reasons.', 'awareness', 'distraction_logs', 5, 80, 'search', 'common'),
  ('streak-3', 'Three-Day Pulse', 'Show up and focus for 3 consecutive days.', 'consistency', 'streak_days', 3, 120, 'flame', 'rare'),
  ('streak-7', 'Weekly Anchor', 'Maintain a 7-day focus streak through consistency.', 'consistency', 'streak_days', 7, 250, 'calendar-check', 'epic'),
  ('recovery-master', 'Comeback Architect', 'Successfully recover focus 10 times.', 'recovery', 'recoveries', 10, 220, 'shield', 'rare'),
  ('hours-10', 'Deep Builder', 'Reach 600 cumulative focused minutes (10 hours).', 'milestone', 'focus_minutes', 600, 300, 'award', 'epic'),
  ('sessions-25', 'Habit Forged', 'Complete 25 total focus sessions.', 'consistency', 'focus_sessions', 25, 280, 'medal', 'epic')
on conflict (slug) do update set
  title = excluded.title,
  description = excluded.description,
  requirement_value = excluded.requirement_value,
  xp_reward = excluded.xp_reward;
