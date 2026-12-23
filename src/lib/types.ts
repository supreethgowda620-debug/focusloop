export type SessionMode = "focus" | "break" | "long_break";
export type SessionStatus = "completed" | "interrupted" | "cancelled";

export type ScreenTimeCategory =
  | "Social Media"
  | "Messaging"
  | "Entertainment"
  | "Gaming"
  | "Productivity"
  | "Academic"
  | "Others";

export type DistractionCategory =
  | "Social Media"
  | "Messaging"
  | "Entertainment"
  | "Gaming"
  | "Academic Drift"
  | "Environment"
  | "Others";

export type TriggerSource =
  | "Notification"
  | "Habit/Boredom"
  | "Peer/Message"
  | "Fatigue"
  | "Stress/Overwhelm"
  | "Environment"
  | "Curiosity"
  | "Other";

export type RecoveryType =
  | "breathing"
  | "micro_break"
  | "task_split"
  | "environment"
  | "movement"
  | "digital_reset";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  academic_focus: string | null;
  study_goal_minutes: number;
  daily_screen_limit_minutes: number;
  preferred_focus_minutes: number;
  preferred_break_minutes: number;
  timezone: string;
  sound_enabled: boolean;
  sync_token?: string | null;
  created_at: string;
  updated_at: string;
}

export interface FocusSession {
  id: string;
  user_id: string;
  subject: string;
  task_label: string | null;
  mode: SessionMode;
  planned_minutes: number;
  actual_minutes: number;
  status: SessionStatus;
  interruptions_count: number;
  started_at: string;
  ended_at: string;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface ScreenTimeRecord {
  id: string;
  user_id: string;
  record_date: string;
  app_name: string;
  category: ScreenTimeCategory;
  duration_minutes: number;
  notes: string | null;
  source?: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface DistractionRecord {
  id: string;
  user_id: string;
  session_id: string | null;
  category: DistractionCategory;
  reason: string;
  trigger_source: TriggerSource;
  duration_minutes: number;
  severity: number;
  occurred_at: string;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface RecoveryActivity {
  id: string;
  slug: string;
  title: string;
  description: string;
  activity_type: RecoveryType;
  target_categories: string[];
  target_triggers: string[];
  duration_minutes: number;
  energy_level: "calm" | "energizing" | "grounding";
  instructions: string[];
}

export interface RecoveryOutcome {
  id: string;
  user_id: string;
  distraction_id: string | null;
  activity_id: string | null;
  session_id: string | null;
  reason_summary: string;
  recommended_action: string;
  status: "started" | "completed" | "skipped";
  resumed_focus: boolean;
  effectiveness_rating: number | null;
  recovery_seconds: number;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface Challenge {
  id: string;
  slug: string;
  title: string;
  description: string;
  scope: "daily" | "weekly";
  metric_type:
    | "focus_sessions"
    | "focus_minutes"
    | "recoveries"
    | "distraction_logs"
    | "screen_time_logs"
    | "streak_days"
    | "completed_rate";
  target_value: number;
  xp_reward: number;
  icon: string;
  accent_color: string;
}

export interface UserChallenge {
  id: string;
  user_id: string;
  challenge_id: string;
  period_key: string;
  current_progress: number;
  target_value: number;
  completed: boolean;
  completed_at: string | null;
}

export interface Achievement {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: "consistency" | "recovery" | "awareness" | "milestone";
  requirement_type: string;
  requirement_value: number;
  xp_reward: number;
  icon: string;
  rarity: "common" | "rare" | "epic";
}

export interface UserAchievement {
  id: string;
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
}

export interface UserProgress {
  user_id: string;
  total_xp: number;
  level: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  total_focus_minutes: number;
  total_recoveries: number;
  personal_best_session_minutes: number;
  personal_best_daily_minutes: number;
  updated_at: string;
}

export interface ActionResult<T = void> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

export interface UserDataset {
  profile: Profile | null;
  sessions: FocusSession[];
  screenTime: ScreenTimeRecord[];
  distractions: DistractionRecord[];
  recoveryActivities: RecoveryActivity[];
  recoveryOutcomes: RecoveryOutcome[];
  challenges: Challenge[];
  userChallenges: UserChallenge[];
  achievements: Achievement[];
  userAchievements: UserAchievement[];
  progress: UserProgress | null;
}
