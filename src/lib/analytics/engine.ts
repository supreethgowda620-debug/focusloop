import type {
  DistractionRecord,
  FocusSession,
  RecoveryOutcome,
  ScreenTimeRecord,
} from "../types";
import { getDateKey, getStartOfWeek, safePercent } from "../utils";

export interface CoreDashboardStats {
  todayFocusMinutes: number;
  todaySessionsCount: number;
  todayDistractionsCount: number;
  todayDistractionMinutes: number;
  todayScreenMinutes: number;
  currentStreak: number;
  longestStreak: number;
  weeklyFocusMinutes: number;
  weeklySessionsCompleted: number;
  weeklySessionsTotal: number;
  weeklyCompletionRate: number;
  weeklyDistractions: number;
  weeklyScreenMinutes: number;
  recoverySuccessRate: number;
  totalRecoveries: number;
  habitScore: number;
  habitGrade: string;
  focusDeltaPct: number;
}

export interface DailySeriesPoint {
  date: string;
  day: string;
  focusMinutes: number;
  sessions: number;
  distractions: number;
  distractionMinutes: number;
  screenMinutes: number;
  productiveScreenMinutes: number;
  recoveries: number;
}

export interface DistributionSlice {
  name: string;
  value: number;
  count: number;
  percentage: number;
}

export interface HourlyBucket {
  hour: number;
  label: string;
  focusMinutes: number;
  completedSessions: number;
  distractions: number;
  distractionMinutes: number;
  focusEfficiency: number;
}

export function computeStreaks(sessions: FocusSession[]): { current: number; longest: number } {
  const focusDays = new Set<string>();
  for (const s of sessions) {
    if (s.mode === "focus" && s.actual_minutes >= 5 && s.status !== "cancelled") {
      focusDays.add(getDateKey(new Date(s.started_at)));
    }
  }
  if (focusDays.size === 0) return { current: 0, longest: 0 };

  const sortedDays = Array.from(focusDays).sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sortedDays.length; i++) {
    const prev = new Date(sortedDays[i - 1] + "T00:00:00");
    const curr = new Date(sortedDays[i] + "T00:00:00");
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  // Current streak counts backwards from today (or yesterday if not studied yet today)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let cursor = new Date(today);
  if (!focusDays.has(getDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let current = 0;
  while (focusDays.has(getDateKey(cursor))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { current, longest };
}

export function computeCoreStats(
  sessions: FocusSession[],
  screenTime: ScreenTimeRecord[],
  distractions: DistractionRecord[],
  recoveries: RecoveryOutcome[]
): CoreDashboardStats {
  const todayKey = getDateKey(new Date());
  const weekStart = getStartOfWeek(new Date());
  const prevWeekStart = new Date(weekStart);
  prevWeekStart.setDate(prevWeekStart.getDate() - 7);

  const focusOnly = sessions.filter((s) => s.mode === "focus" && s.status !== "cancelled");

  const todaySessions = focusOnly.filter((s) => getDateKey(new Date(s.started_at)) === todayKey);
  const todayFocusMinutes = todaySessions.reduce((acc, s) => acc + s.actual_minutes, 0);

  const todayDistractions = distractions.filter((d) => getDateKey(new Date(d.occurred_at)) === todayKey);
  const todayDistractionMinutes = todayDistractions.reduce((acc, d) => acc + d.duration_minutes, 0);

  const todayScreenMinutes = screenTime
    .filter((r) => r.record_date === todayKey)
    .reduce((acc, r) => acc + r.duration_minutes, 0);

  const weeklySessions = focusOnly.filter((s) => new Date(s.started_at) >= weekStart);
  const prevWeeklySessions = focusOnly.filter((s) => {
    const dt = new Date(s.started_at);
    return dt >= prevWeekStart && dt < weekStart;
  });

  const weeklyFocusMinutes = weeklySessions.reduce((acc, s) => acc + s.actual_minutes, 0);
  const prevWeeklyFocusMinutes = prevWeeklySessions.reduce((acc, s) => acc + s.actual_minutes, 0);
  const focusDeltaPct =
    prevWeeklyFocusMinutes > 0
      ? Math.round(((weeklyFocusMinutes - prevWeeklyFocusMinutes) / prevWeeklyFocusMinutes) * 100)
      : weeklyFocusMinutes > 0
        ? 100
        : 0;

  const weeklySessionsCompleted = weeklySessions.filter((s) => s.status === "completed").length;
  const weeklyCompletionRate =
    weeklySessions.length > 0
      ? Math.round((weeklySessionsCompleted / weeklySessions.length) * 100)
      : 0;

  const weeklyDistractions = distractions.filter((d) => new Date(d.occurred_at) >= weekStart).length;
  const weeklyScreenMinutes = screenTime
    .filter((r) => new Date(r.record_date + "T00:00:00") >= weekStart)
    .reduce((acc, r) => acc + r.duration_minutes, 0);

  const completedRecoveries = recoveries.filter((r) => r.status === "completed");
  const successfulRecoveries = completedRecoveries.filter((r) => r.resumed_focus);
  const recoverySuccessRate =
    completedRecoveries.length > 0
      ? Math.round((successfulRecoveries.length / completedRecoveries.length) * 100)
      : 0;

  const streaks = computeStreaks(sessions);

  // Composite Habit Score (0-100): rewards consistency, completion & recovery
  const consistencyScore = Math.min(35, streaks.current * 5);
  const completionScore = weeklySessions.length > 0 ? Math.round((weeklyCompletionRate / 100) * 35) : 0;
  const recoveryScore = completedRecoveries.length > 0 ? Math.round((recoverySuccessRate / 100) * 20) : 0;
  const volumeScore = Math.min(10, Math.round(weeklyFocusMinutes / 30));
  const habitScore = Math.min(100, consistencyScore + completionScore + recoveryScore + volumeScore);

  const habitGrade =
    habitScore >= 88
      ? "A"
      : habitScore >= 78
        ? "A-"
        : habitScore >= 68
          ? "B+"
          : habitScore >= 58
            ? "B"
            : habitScore >= 45
              ? "C+"
              : habitScore > 0
                ? "C"
                : "—";

  return {
    todayFocusMinutes,
    todaySessionsCount: todaySessions.length,
    todayDistractionsCount: todayDistractions.length,
    todayDistractionMinutes,
    todayScreenMinutes,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    weeklyFocusMinutes,
    weeklySessionsCompleted,
    weeklySessionsTotal: weeklySessions.length,
    weeklyCompletionRate,
    weeklyDistractions,
    weeklyScreenMinutes,
    recoverySuccessRate,
    totalRecoveries: completedRecoveries.length,
    habitScore,
    habitGrade,
    focusDeltaPct,
  };
}

export function buildWeeklySeries(
  sessions: FocusSession[],
  screenTime: ScreenTimeRecord[],
  distractions: DistractionRecord[],
  recoveries: RecoveryOutcome[]
): DailySeriesPoint[] {
  const weekStart = getStartOfWeek(new Date());
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const map = new Map<string, DailySeriesPoint>();

  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    const key = getDateKey(d);
    map.set(key, {
      date: key,
      day: dayNames[i],
      focusMinutes: 0,
      sessions: 0,
      distractions: 0,
      distractionMinutes: 0,
      screenMinutes: 0,
      productiveScreenMinutes: 0,
      recoveries: 0,
    });
  }

  for (const s of sessions) {
    if (s.mode !== "focus" || s.status === "cancelled") continue;
    const pt = map.get(getDateKey(new Date(s.started_at)));
    if (pt) {
      pt.focusMinutes += s.actual_minutes;
      pt.sessions += 1;
    }
  }

  for (const d of distractions) {
    const pt = map.get(getDateKey(new Date(d.occurred_at)));
    if (pt) {
      pt.distractions += 1;
      pt.distractionMinutes += d.duration_minutes;
    }
  }

  for (const r of screenTime) {
    const pt = map.get(r.record_date);
    if (pt) {
      pt.screenMinutes += r.duration_minutes;
      if (r.category === "Academic" || r.category === "Productivity") {
        pt.productiveScreenMinutes += r.duration_minutes;
      }
    }
  }

  for (const rec of recoveries) {
    if (rec.status !== "completed") continue;
    const pt = map.get(getDateKey(new Date(rec.created_at)));
    if (pt) pt.recoveries += 1;
  }

  return Array.from(map.values());
}

export function buildLastNDaysSeries(
  days: number,
  sessions: FocusSession[],
  screenTime: ScreenTimeRecord[],
  distractions: DistractionRecord[]
): DailySeriesPoint[] {
  const map = new Map<string, DailySeriesPoint>();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = getDateKey(d);
    map.set(key, {
      date: key,
      day: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      focusMinutes: 0,
      sessions: 0,
      distractions: 0,
      distractionMinutes: 0,
      screenMinutes: 0,
      productiveScreenMinutes: 0,
      recoveries: 0,
    });
  }

  for (const s of sessions) {
    if (s.mode !== "focus" || s.status === "cancelled") continue;
    const pt = map.get(getDateKey(new Date(s.started_at)));
    if (pt) {
      pt.focusMinutes += s.actual_minutes;
      pt.sessions += 1;
    }
  }

  for (const d of distractions) {
    const pt = map.get(getDateKey(new Date(d.occurred_at)));
    if (pt) {
      pt.distractions += 1;
      pt.distractionMinutes += d.duration_minutes;
    }
  }

  for (const r of screenTime) {
    const pt = map.get(r.record_date);
    if (pt) {
      pt.screenMinutes += r.duration_minutes;
      if (r.category === "Academic" || r.category === "Productivity") {
        pt.productiveScreenMinutes += r.duration_minutes;
      }
    }
  }

  return Array.from(map.values());
}

export function buildCategoryDistribution(
  items: Array<{ category: string; duration_minutes: number }>
): DistributionSlice[] {
  const counts = new Map<string, { value: number; count: number }>();
  let total = 0;
  for (const item of items) {
    const prev = counts.get(item.category) ?? { value: 0, count: 0 };
    counts.set(item.category, {
      value: prev.value + item.duration_minutes,
      count: prev.count + 1,
    });
    total += item.duration_minutes;
  }

  return Array.from(counts.entries())
    .map(([name, { value, count }]) => ({
      name,
      value,
      count,
      percentage: safePercent(value, total),
    }))
    .sort((a, b) => b.value - a.value);
}

export function buildHourlyProfile(
  sessions: FocusSession[],
  distractions: DistractionRecord[]
): HourlyBucket[] {
  const buckets: HourlyBucket[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    focusMinutes: 0,
    completedSessions: 0,
    distractions: 0,
    distractionMinutes: 0,
    focusEfficiency: 0,
  }));

  for (const s of sessions) {
    if (s.mode !== "focus" || s.status === "cancelled") continue;
    const h = new Date(s.started_at).getHours();
    buckets[h].focusMinutes += s.actual_minutes;
    if (s.status === "completed") buckets[h].completedSessions += 1;
  }

  for (const d of distractions) {
    const h = new Date(d.occurred_at).getHours();
    buckets[h].distractions += 1;
    buckets[h].distractionMinutes += d.duration_minutes;
  }

  for (const b of buckets) {
    const total = b.focusMinutes + b.distractionMinutes;
    b.focusEfficiency = total > 0 ? Math.round((b.focusMinutes / total) * 100) : 0;
  }

  return buckets;
}

export function buildPersonalizedInsights(
  stats: CoreDashboardStats,
  distractions: DistractionRecord[],
  screenTime: ScreenTimeRecord[],
  sessions: FocusSession[]
): Array<{ title: string; detail: string; actionLabel: string; actionHref: string; tone: "cyan" | "magenta" | "emerald" | "amber" }> {
  const insights: Array<{ title: string; detail: string; actionLabel: string; actionHref: string; tone: "cyan" | "magenta" | "emerald" | "amber" }> = [];

  if (sessions.length === 0 && distractions.length === 0) {
    return [
      {
        title: "Start Your Baseline Loop",
        detail: "Run one 15 or 25-minute focus sprint so FocusLoop can map your concentration curve and build personalized advice.",
        actionLabel: "Open Focus Timer",
        actionHref: "/timer",
        tone: "cyan",
      },
      {
        title: "Capture Your First Trigger",
        detail: "Log the next interruption in your Distraction Journal — understanding the 'why' unlocks Distraction DNA.",
        actionLabel: "Open Journal",
        actionHref: "/distractions",
        tone: "magenta",
      },
    ];
  }

  const distByCat = buildCategoryDistribution(distractions);
  if (distByCat[0] && distByCat[0].percentage >= 30) {
    insights.push({
      title: `Top Leak: ${distByCat[0].name} (${distByCat[0].percentage}%)`,
      detail: `${distByCat[0].name} caused ${distByCat[0].count} logged interruption(s). Try placing apps in a secondary folder or enabling Do Not Disturb during sprints.`,
      actionLabel: "Launch Focus Rescue",
      actionHref: "/rescue",
      tone: "magenta",
    });
  }

  if (stats.weeklySessionsTotal >= 2 && stats.weeklyCompletionRate < 70) {
    insights.push({
      title: "Switch to Shorter Micro-Sprints",
      detail: `Your weekly completion rate is ${stats.weeklyCompletionRate}%. Stepping down to 15-minute sprints helps rebuild uninterrupted momentum.`,
      actionLabel: "Start 15m Sprint",
      actionHref: "/timer",
      tone: "amber",
    });
  } else if (stats.weeklySessionsTotal >= 3 && stats.weeklyCompletionRate >= 80) {
    insights.push({
      title: "Strong Session Follow-Through",
      detail: `You completed ${stats.weeklyCompletionRate}% of your study blocks this week. You can comfortably step up to 45-minute deep work sessions.`,
      actionLabel: "Try Deep Block",
      actionHref: "/timer",
      tone: "emerald",
    });
  }

  const nonProductiveMins = screenTime
    .filter((r) => r.category !== "Academic" && r.category !== "Productivity")
    .reduce((acc, r) => acc + r.duration_minutes, 0);
  if (nonProductiveMins >= 240) {
    insights.push({
      title: "Reclaim Screen Time Balance",
      detail: `You have logged ${Math.round(nonProductiveMins / 60)}h of leisure screen time across recent entries. Try inspecting your peak hours in Focus Forecast.`,
      actionLabel: "View Forecast",
      actionHref: "/forecast",
      tone: "cyan",
    });
  }

  if (insights.length < 2) {
    insights.push({
      title: "Keep Your Recovery Loop Active",
      detail: stats.totalRecoveries > 0
        ? `Your focus recovery success rate is ${stats.recoverySuccessRate}% across ${stats.totalRecoveries} reset(s).`
        : "Use Instant Focus Rescue the next time an interruption hits to train faster bounce-backs.",
      actionLabel: "Open Rescue",
      actionHref: "/rescue",
      tone: "cyan",
    });
  }

  return insights.slice(0, 3);
}
