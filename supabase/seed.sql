-- =============================================================================
-- FocusLoop — Optional Demo Seed Script (SEPARATED FROM REAL USER DATA)
-- =============================================================================
-- All seeded records are flagged with is_demo = true so they can be easily
-- distinguished or cleared in Settings at any time.
--
-- Option A (Recommended): Sign in to the app, go to Settings -> "Load Demo Dataset"
-- which calls /api/seed-demo for the authenticated user securely via RLS.
--
-- Option B (SQL Editor): Replace YOUR_USER_UUID below with an auth.users.id value
-- and run this script.
-- =============================================================================

/*
do $$
declare
  v_user_id uuid := 'YOUR_USER_UUID';
begin
  -- Clear any previous demo records for this user only
  delete from public.recovery_outcomes where user_id = v_user_id and is_demo = true;
  delete from public.distraction_records where user_id = v_user_id and is_demo = true;
  delete from public.screen_time_records where user_id = v_user_id and is_demo = true;
  delete from public.focus_sessions where user_id = v_user_id and is_demo = true;

  -- Sample 7-day Focus Sessions
  insert into public.focus_sessions (user_id, subject, task_label, mode, planned_minutes, actual_minutes, status, interruptions_count, started_at, ended_at, notes, is_demo)
  values
    (v_user_id, 'Data Structures', 'Graph traversal notes', 'focus', 25, 25, 'completed', 0, now() - interval '6 days' + interval '9 hours', now() - interval '6 days' + interval '9 hours 25 minutes', 'Clean morning session', true),
    (v_user_id, 'Operating Systems', 'Process scheduling exercises', 'focus', 45, 45, 'completed', 1, now() - interval '5 days' + interval '10 hours', now() - interval '5 days' + interval '10 hours 45 minutes', 'Good momentum after phone silent', true),
    (v_user_id, 'DBMS', 'Normalization practice', 'focus', 25, 14, 'interrupted', 2, now() - interval '4 days' + interval '19 hours', now() - interval '4 days' + interval '19 hours 14 minutes', 'Pulled away by group chat', true),
    (v_user_id, 'Computer Networks', 'TCP congestion control', 'focus', 30, 30, 'completed', 0, now() - interval '3 days' + interval '9 hours', now() - interval '3 days' + interval '9 hours 30 minutes', 'High clarity morning block', true),
    (v_user_id, 'Algorithms', 'Dynamic programming problems', 'focus', 45, 45, 'completed', 0, now() - interval '2 days' + interval '10 hours', now() - interval '2 days' + interval '10 hours 45 minutes', 'Phone kept in backpack', true),
    (v_user_id, 'DBMS', 'SQL joins & indexing', 'focus', 25, 18, 'interrupted', 1, now() - interval '1 day' + interval '21 hours', now() - interval '1 day' + interval '21 hours 18 minutes', 'Tired and drifted to YouTube', true),
    (v_user_id, 'Software Engineering', 'System design slides', 'focus', 25, 25, 'completed', 0, now() - interval '2 hours', now() - interval '1 hour 35 minutes', 'Finished cleanly', true);

  -- Sample Screen Time Records
  insert into public.screen_time_records (user_id, record_date, app_name, category, duration_minutes, notes, is_demo)
  values
    (v_user_id, current_date - 3, 'Instagram', 'Social Media', 65, 'Evening scrolling', true),
    (v_user_id, current_date - 3, 'VS Code', 'Academic', 140, 'Lab work', true),
    (v_user_id, current_date - 2, 'WhatsApp', 'Messaging', 42, 'Project group chat', true),
    (v_user_id, current_date - 2, 'YouTube', 'Entertainment', 75, 'Watched tech clips after dinner', true),
    (v_user_id, current_date - 1, 'Instagram', 'Social Media', 50, 'Break turned longer', true),
    (v_user_id, current_date - 1, 'Notion', 'Productivity', 95, 'Exam revision notes', true),
    (v_user_id, current_date, 'Instagram', 'Social Media', 28, 'Morning check', true),
    (v_user_id, current_date, 'Discord', 'Messaging', 22, 'Team sync', true),
    (v_user_id, current_date, 'VS Code', 'Academic', 110, 'Project build', true);

  -- Sample Distraction Records
  insert into public.distraction_records (user_id, category, reason, trigger_source, duration_minutes, severity, occurred_at, notes, is_demo)
  values
    (v_user_id, 'Social Media', 'Opened Instagram reels out of habit', 'Habit/Boredom', 15, 4, now() - interval '5 days' + interval '20 hours', 'Happened right after lecture', true),
    (v_user_id, 'Messaging', 'WhatsApp group notification buzzed', 'Notification', 10, 3, now() - interval '4 days' + interval '19 hours', 'Interrupted DBMS block', true),
    (v_user_id, 'Entertainment', 'Autoplay YouTube recommendations', 'Curiosity', 22, 4, now() - interval '3 days' + interval '21 hours', 'Side tab stayed open', true),
    (v_user_id, 'Social Media', 'Checked feed between practice questions', 'Habit/Boredom', 12, 3, now() - interval '2 days' + interval '15 hours', 'Bored during hard DP problem', true),
    (v_user_id, 'Messaging', 'Discord study server ping', 'Peer/Message', 8, 2, now() - interval '1 day' + interval '18 hours', 'Answered quickly', true),
    (v_user_id, 'Entertainment', 'Fatigue led to streaming clips', 'Fatigue', 18, 4, now() - interval '1 day' + interval '21 hours', 'Should stop deep study earlier', true);
end $$;
*/
