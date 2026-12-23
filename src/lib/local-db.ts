import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import type {
  Achievement,
  Challenge,
  DistractionRecord,
  FocusSession,
  Profile,
  RecoveryActivity,
  RecoveryOutcome,
  ScreenTimeRecord,
  UserAchievement,
  UserChallenge,
  UserDataset,
  UserProgress,
} from "./types";
import { computeStreaks } from "./analytics/engine";
import { getDateKey, getStartOfWeek, getWeekKey, levelFromXp } from "./utils";

const LOCAL_DB_PATH = path.join(process.cwd(), ".local-focusloop-db.json");
export const LOCAL_USER_ID = "local-student-workspace";

export const CATALOG_RECOVERY_ACTIVITIES: RecoveryActivity[] = [
  {
    id: "act-box-breathing",
    slug: "box-breathing-reset",
    title: "Box Breathing Reset",
    description: "A 4-4-4-4 paced breathing cycle that down-regulates dopamine craving and resets attention after feed scrolling.",
    activity_type: "breathing",
    target_categories: ["Social Media", "Messaging", "Entertainment"],
    target_triggers: ["Notification", "Habit/Boredom", "Stress/Overwhelm"],
    duration_minutes: 2,
    energy_level: "calm",
    instructions: [
      "Inhale slowly through your nose for 4 seconds.",
      "Hold gently for 4 seconds.",
      "Exhale completely for 4 seconds.",
      "Hold empty for 4 seconds. Repeat 6 cycles.",
    ],
  },
  {
    id: "act-micro-task",
    slug: "micro-task-splitter",
    title: "2-Minute Micro-Task Split",
    description: "Breaks a heavy or intimidating assignment into a single tiny starter step you can finish in 120 seconds.",
    activity_type: "task_split",
    target_categories: ["Academic Drift", "Others", "Social Media"],
    target_triggers: ["Stress/Overwhelm", "Habit/Boredom"],
    duration_minutes: 2,
    energy_level: "grounding",
    instructions: [
      "Write the exact topic you stalled on.",
      "Shrink it to ONE concrete action (e.g., open doc & write 2 lines).",
      "Commit to a 10-minute ignition sprint only.",
    ],
  },
  {
    id: "act-digital-friction",
    slug: "digital-friction-lock",
    title: "Digital Friction Sweep",
    description: "Adds a 10-second physical barrier between you and the tempting app so autopilot opening stops.",
    activity_type: "digital_reset",
    target_categories: ["Social Media", "Gaming", "Entertainment"],
    target_triggers: ["Notification", "Habit/Boredom", "Curiosity"],
    duration_minutes: 3,
    energy_level: "grounding",
    instructions: [
      "Close every non-study browser tab immediately.",
      "Enable Do Not Disturb for the next 30 minutes.",
      "Place your phone face-down outside arm's reach.",
    ],
  },
  {
    id: "act-eye-reset",
    slug: "eye-and-posture-reset",
    title: "20-20-20 Eyes & Stretch",
    description: "Relieves screen fatigue and physical tension that quietly push students toward passive video scrolling.",
    activity_type: "movement",
    target_categories: ["Entertainment", "Gaming", "Others"],
    target_triggers: ["Fatigue", "Environment"],
    duration_minutes: 3,
    energy_level: "energizing",
    instructions: [
      "Stand up and roll your shoulders back 5 times.",
      "Look at an object at least 20 feet away for 20 seconds.",
      "Drink a full glass of water before sitting down.",
    ],
  },
  {
    id: "act-parking-lot",
    slug: "notification-batch-note",
    title: "Parking Lot Capture",
    description: "Writes down the message or curiosity pulling at your mind so you can safely handle it after your focus block.",
    activity_type: "environment",
    target_categories: ["Messaging", "Others"],
    target_triggers: ["Peer/Message", "Notification", "Curiosity"],
    duration_minutes: 1,
    energy_level: "calm",
    instructions: [
      "Write the pending reply or thought in one line.",
      "Schedule a reply window at your next scheduled break.",
      "Return to your current study block guilt-free.",
    ],
  },
  {
    id: "act-478-breath",
    slug: "energize-breath-4-7-8",
    title: "4-7-8 Evening Wind-Down",
    description: "Calms racing late-night thoughts and transitions your brain out of restless multitasking.",
    activity_type: "breathing",
    target_categories: ["Entertainment", "Social Media", "Academic Drift"],
    target_triggers: ["Stress/Overwhelm", "Fatigue"],
    duration_minutes: 3,
    energy_level: "calm",
    instructions: [
      "Inhale quietly through your nose for 4 seconds.",
      "Hold your breath comfortably for 7 seconds.",
      "Exhale with a soft whoosh for 8 seconds.",
      "Repeat 4 rounds, softening your jaw and shoulders.",
    ],
  },
];

export const CATALOG_CHALLENGES: Challenge[] = [
  { id: "ch-daily-2-sprints", slug: "daily-two-sprints", title: "Steady Start", description: "Complete 2 focused study sessions today — consistency beats marathons.", scope: "daily", metric_type: "focus_sessions", target_value: 2, xp_reward: 60, icon: "timer", accent_color: "cyan" },
  { id: "ch-daily-log", slug: "daily-log-awareness", title: "Pattern Spotter", description: "Log at least 1 distraction reason today to train self-awareness.", scope: "daily", metric_type: "distraction_logs", target_value: 1, xp_reward: 40, icon: "notebook", accent_color: "magenta" },
  { id: "ch-daily-rescue", slug: "daily-quick-rescue", title: "Bounce Back", description: "Finish 1 Instant Focus Rescue flow and return to studying.", scope: "daily", metric_type: "recoveries", target_value: 1, xp_reward: 55, icon: "heart-pulse", accent_color: "emerald" },
  { id: "ch-daily-screen", slug: "daily-screen-checkin", title: "Usage Check-In", description: "Record your daily screen time for at least 1 app category.", scope: "daily", metric_type: "screen_time_logs", target_value: 1, xp_reward: 35, icon: "smartphone", accent_color: "amber" },
  { id: "ch-weekly-10", slug: "weekly-ten-sessions", title: "Rhythm Builder", description: "Complete 10 focus sessions this week across at least a few days.", scope: "weekly", metric_type: "focus_sessions", target_value: 10, xp_reward: 220, icon: "flame", accent_color: "cyan" },
  { id: "ch-weekly-180m", slug: "weekly-three-hours", title: "Sustainable Momentum", description: "Accumulate 180 focused minutes this week without burnout.", scope: "weekly", metric_type: "focus_minutes", target_value: 180, xp_reward: 250, icon: "clock", accent_color: "magenta" },
  { id: "ch-weekly-4-rescues", slug: "weekly-four-rescues", title: "Recovery Specialist", description: "Successfully complete 4 focus recovery resets this week.", scope: "weekly", metric_type: "recoveries", target_value: 4, xp_reward: 200, icon: "shield-check", accent_color: "emerald" },
  { id: "ch-weekly-5d", slug: "weekly-five-days", title: "Five-Day Anchor", description: "Maintain a 5-day active focus streak.", scope: "weekly", metric_type: "streak_days", target_value: 5, xp_reward: 300, icon: "trophy", accent_color: "amber" },
];

export const CATALOG_ACHIEVEMENTS: Achievement[] = [
  { id: "ach-first-session", slug: "first-session", title: "First Signal", description: "Complete your very first focus session in FocusLoop.", category: "milestone", requirement_type: "focus_sessions", requirement_value: 1, xp_reward: 50, icon: "zap", rarity: "common" },
  { id: "ach-first-recovery", slug: "first-recovery", title: "Reset Initiated", description: "Complete your first guided recovery activity.", category: "recovery", requirement_type: "recoveries", requirement_value: 1, xp_reward: 60, icon: "refresh-cw", rarity: "common" },
  { id: "ach-aware-5", slug: "aware-mind", title: "Root Cause Detective", description: "Log 5 distraction entries with clear reasons.", category: "awareness", requirement_type: "distraction_logs", requirement_value: 5, xp_reward: 80, icon: "search", rarity: "common" },
  { id: "ach-streak-3", slug: "streak-3", title: "Three-Day Pulse", description: "Show up and focus for 3 consecutive days.", category: "consistency", requirement_type: "streak_days", requirement_value: 3, xp_reward: 120, icon: "flame", rarity: "rare" },
  { id: "ach-streak-7", slug: "streak-7", title: "Weekly Anchor", description: "Maintain a 7-day focus streak through consistency.", category: "consistency", requirement_type: "streak_days", requirement_value: 7, xp_reward: 250, icon: "calendar-check", rarity: "epic" },
  { id: "ach-recovery-10", slug: "recovery-master", title: "Comeback Architect", description: "Successfully recover focus 10 times.", category: "recovery", requirement_type: "recoveries", requirement_value: 10, xp_reward: 220, icon: "shield", rarity: "rare" },
  { id: "ach-hours-10", slug: "hours-10", title: "Deep Builder", description: "Reach 600 cumulative focused minutes (10 hours).", category: "milestone", requirement_type: "focus_minutes", requirement_value: 600, xp_reward: 300, icon: "award", rarity: "epic" },
  { id: "ach-sessions-25", slug: "sessions-25", title: "Habit Forged", description: "Complete 25 total focus sessions.", category: "consistency", requirement_type: "focus_sessions", requirement_value: 25, xp_reward: 280, icon: "medal", rarity: "epic" },
];

interface LocalDbState {
  profile: Profile;
  sessions: FocusSession[];
  screenTime: ScreenTimeRecord[];
  distractions: DistractionRecord[];
  recoveryOutcomes: RecoveryOutcome[];
  userChallenges: UserChallenge[];
  userAchievements: UserAchievement[];
  progress: UserProgress;
}

function defaultLocalState(): LocalDbState {
  const now = new Date().toISOString();
  return {
    profile: {
      id: LOCAL_USER_ID,
      email: "local@focusloop.app",
      full_name: "Student",
      avatar_url: null,
      academic_focus: "Computer Science",
      study_goal_minutes: 120,
      daily_screen_limit_minutes: 240,
      preferred_focus_minutes: 25,
      preferred_break_minutes: 5,
      timezone: "Asia/Kolkata",
      sound_enabled: true,
      created_at: now,
      updated_at: now,
    },
    sessions: [],
    screenTime: [],
    distractions: [],
    recoveryOutcomes: [],
    userChallenges: [],
    userAchievements: [],
    progress: {
      user_id: LOCAL_USER_ID,
      total_xp: 0,
      level: 1,
      current_streak: 0,
      longest_streak: 0,
      last_active_date: null,
      total_focus_minutes: 0,
      total_recoveries: 0,
      personal_best_session_minutes: 0,
      personal_best_daily_minutes: 0,
      updated_at: now,
    },
  };
}

function recomputeLocalProgress(state: LocalDbState): LocalDbState {
  const focusOnly = state.sessions.filter((s) => s.mode === "focus" && s.status !== "cancelled");
  const completedSessions = focusOnly.filter((s) => s.status === "completed");
  const completedRecoveries = state.recoveryOutcomes.filter((r) => r.status === "completed");

  const todayKey = getDateKey(new Date());
  const weekKey = getWeekKey(new Date());
  const weekStart = getStartOfWeek(new Date());

  const streaks = computeStreaks(state.sessions);
  const totalFocusMinutes = focusOnly.reduce((acc, s) => acc + s.actual_minutes, 0);
  const bestSessionMinutes = focusOnly.reduce((max, s) => Math.max(max, s.actual_minutes), 0);

  const dailyTotals = new Map<string, number>();
  for (const s of focusOnly) {
    const dk = getDateKey(new Date(s.started_at));
    dailyTotals.set(dk, (dailyTotals.get(dk) ?? 0) + s.actual_minutes);
  }
  const bestDailyMinutes = Array.from(dailyTotals.values()).reduce((max, v) => Math.max(max, v), 0);

  const todaySessions = completedSessions.filter((s) => getDateKey(new Date(s.started_at)) === todayKey).length;
  const todayMinutes = dailyTotals.get(todayKey) ?? 0;
  const todayRecoveries = completedRecoveries.filter((r) => getDateKey(new Date(r.created_at)) === todayKey).length;
  const todayDistractions = state.distractions.filter((d) => getDateKey(new Date(d.occurred_at)) === todayKey).length;
  const todayScreenLogs = state.screenTime.filter((r) => r.record_date === todayKey).length;

  const weekSessions = completedSessions.filter((s) => new Date(s.started_at) >= weekStart).length;
  const weekMinutes = focusOnly
    .filter((s) => new Date(s.started_at) >= weekStart)
    .reduce((acc, s) => acc + s.actual_minutes, 0);
  const weekRecoveries = completedRecoveries.filter((r) => new Date(r.created_at) >= weekStart).length;
  const weekDistractions = state.distractions.filter((d) => new Date(d.occurred_at) >= weekStart).length;
  const weekScreenLogs = state.screenTime.filter((r) => new Date(r.record_date + "T00:00:00") >= weekStart).length;

  let xpEarned =
    completedSessions.length * 25 +
    completedRecoveries.length * 20 +
    state.distractions.length * 8 +
    state.screenTime.length * 5;

  const nextUc: UserChallenge[] = [];
  for (const ch of CATALOG_CHALLENGES) {
    const periodKey = ch.scope === "daily" ? todayKey : weekKey;
    let progress = 0;
    if (ch.metric_type === "focus_sessions") progress = ch.scope === "daily" ? todaySessions : weekSessions;
    else if (ch.metric_type === "focus_minutes") progress = ch.scope === "daily" ? todayMinutes : weekMinutes;
    else if (ch.metric_type === "recoveries") progress = ch.scope === "daily" ? todayRecoveries : weekRecoveries;
    else if (ch.metric_type === "distraction_logs") progress = ch.scope === "daily" ? todayDistractions : weekDistractions;
    else if (ch.metric_type === "screen_time_logs") progress = ch.scope === "daily" ? todayScreenLogs : weekScreenLogs;
    else if (ch.metric_type === "streak_days") progress = streaks.current;

    const completed = progress >= ch.target_value;
    if (completed) xpEarned += ch.xp_reward;
    nextUc.push({
      id: `uc-${ch.id}-${periodKey}`,
      user_id: LOCAL_USER_ID,
      challenge_id: ch.id,
      period_key: periodKey,
      current_progress: Math.min(progress, ch.target_value),
      target_value: ch.target_value,
      completed,
      completed_at: completed ? new Date().toISOString() : null,
    });
  }

  const unlockedMap = new Map(state.userAchievements.map((ua) => [ua.achievement_id, ua]));
  const nextUa: UserAchievement[] = [];
  for (const ach of CATALOG_ACHIEVEMENTS) {
    let met = false;
    if (ach.requirement_type === "focus_sessions") met = completedSessions.length >= ach.requirement_value;
    else if (ach.requirement_type === "recoveries") met = completedRecoveries.length >= ach.requirement_value;
    else if (ach.requirement_type === "distraction_logs") met = state.distractions.length >= ach.requirement_value;
    else if (ach.requirement_type === "streak_days") met = streaks.longest >= ach.requirement_value;
    else if (ach.requirement_type === "focus_minutes") met = totalFocusMinutes >= ach.requirement_value;
    if (met) {
      xpEarned += ach.xp_reward;
      nextUa.push(
        unlockedMap.get(ach.id) ?? {
          id: `ua-${ach.id}`,
          user_id: LOCAL_USER_ID,
          achievement_id: ach.id,
          unlocked_at: new Date().toISOString(),
        }
      );
    }
  }

  const levelInfo = levelFromXp(xpEarned);
  const lastActive = dailyTotals.size > 0 ? Array.from(dailyTotals.keys()).sort().at(-1) ?? null : null;

  state.userChallenges = nextUc;
  state.userAchievements = nextUa;
  state.progress = {
    user_id: LOCAL_USER_ID,
    total_xp: xpEarned,
    level: levelInfo.level,
    current_streak: streaks.current,
    longest_streak: streaks.longest,
    last_active_date: lastActive,
    total_focus_minutes: totalFocusMinutes,
    total_recoveries: completedRecoveries.length,
    personal_best_session_minutes: bestSessionMinutes,
    personal_best_daily_minutes: bestDailyMinutes,
    updated_at: new Date().toISOString(),
  };
  return state;
}

export async function readLocalDb(): Promise<LocalDbState> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as LocalDbState;
    return parsed;
  } catch {
    return defaultLocalState();
  }
}

export async function writeLocalDb(state: LocalDbState): Promise<LocalDbState> {
  const updated = recomputeLocalProgress(state);
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(updated, null, 2), "utf-8");
  return updated;
}

export async function loadLocalDataset(): Promise<UserDataset> {
  const state = await readLocalDb();
  return {
    profile: state.profile,
    sessions: [...state.sessions].sort(
      (a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime()
    ),
    screenTime: [...state.screenTime].sort((a, b) =>
      b.record_date.localeCompare(a.record_date) || b.created_at.localeCompare(a.created_at)
    ),
    distractions: [...state.distractions].sort(
      (a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime()
    ),
    recoveryActivities: CATALOG_RECOVERY_ACTIVITIES,
    recoveryOutcomes: [...state.recoveryOutcomes].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    ),
    challenges: CATALOG_CHALLENGES,
    userChallenges: state.userChallenges,
    achievements: CATALOG_ACHIEVEMENTS,
    userAchievements: state.userAchievements,
    progress: state.progress,
  };
}

export function newLocalId(): string {
  return crypto.randomUUID();
}
