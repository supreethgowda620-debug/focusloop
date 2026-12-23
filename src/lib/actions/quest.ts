"use server";

import { createClient } from "@/lib/supabase/server";
import { computeStreaks } from "@/lib/analytics/engine";
import { getDateKey, getStartOfWeek, getWeekKey, levelFromXp } from "@/lib/utils";

/**
 * Recomputes user progress, streaks, daily/weekly challenge progress,
 * and achievement unlocks deterministically from actual PostgreSQL records.
 * Called automatically whenever a session, distraction, screen-time entry,
 * or recovery outcome is created or updated.
 */
export async function syncUserQuestProgress(userId: string) {
  const supabase = await createClient();

  const [sessionsRes, distractionsRes, screenTimeRes, recoveriesRes, challengesRes, achievementsRes, existingUaRes, existingUcRes] =
    await Promise.all([
      supabase.from("focus_sessions").select("*").eq("user_id", userId),
      supabase.from("distraction_records").select("*").eq("user_id", userId),
      supabase.from("screen_time_records").select("*").eq("user_id", userId),
      supabase.from("recovery_outcomes").select("*").eq("user_id", userId),
      supabase.from("challenges").select("*"),
      supabase.from("achievements").select("*"),
      supabase.from("user_achievements").select("achievement_id").eq("user_id", userId),
      supabase.from("user_challenges").select("*").eq("user_id", userId),
    ]);

  const sessions = sessionsRes.data ?? [];
  const distractions = distractionsRes.data ?? [];
  const screenTime = screenTimeRes.data ?? [];
  const recoveries = recoveriesRes.data ?? [];
  const challenges = challengesRes.data ?? [];
  const achievements = achievementsRes.data ?? [];

  const unlockedSet = new Set((existingUaRes.data ?? []).map((a) => a.achievement_id));
  const ucMap = new Map((existingUcRes.data ?? []).map((uc) => [`${uc.challenge_id}:${uc.period_key}`, uc]));

  const focusOnly = sessions.filter((s) => s.mode === "focus" && s.status !== "cancelled");
  const completedSessions = focusOnly.filter((s) => s.status === "completed");
  const completedRecoveries = recoveries.filter((r) => r.status === "completed");

  const todayKey = getDateKey(new Date());
  const weekKey = getWeekKey(new Date());
  const weekStart = getStartOfWeek(new Date());

  const streaks = computeStreaks(sessions);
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
  const todayDistractions = distractions.filter((d) => getDateKey(new Date(d.occurred_at)) === todayKey).length;
  const todayScreenLogs = screenTime.filter((r) => r.record_date === todayKey).length;

  const weekSessions = completedSessions.filter((s) => new Date(s.started_at) >= weekStart).length;
  const weekMinutes = focusOnly
    .filter((s) => new Date(s.started_at) >= weekStart)
    .reduce((acc, s) => acc + s.actual_minutes, 0);
  const weekRecoveries = completedRecoveries.filter((r) => new Date(r.created_at) >= weekStart).length;
  const weekDistractions = distractions.filter((d) => new Date(d.occurred_at) >= weekStart).length;
  const weekScreenLogs = screenTime.filter((r) => new Date(r.record_date + "T00:00:00") >= weekStart).length;

  let xpEarned =
    completedSessions.length * 25 +
    completedRecoveries.length * 20 +
    distractions.length * 8 +
    screenTime.length * 5;

  // Evaluate Challenges
  for (const ch of challenges) {
    const periodKey = ch.scope === "daily" ? todayKey : weekKey;
    let progress = 0;
    if (ch.metric_type === "focus_sessions") progress = ch.scope === "daily" ? todaySessions : weekSessions;
    else if (ch.metric_type === "focus_minutes") progress = ch.scope === "daily" ? todayMinutes : weekMinutes;
    else if (ch.metric_type === "recoveries") progress = ch.scope === "daily" ? todayRecoveries : weekRecoveries;
    else if (ch.metric_type === "distraction_logs") progress = ch.scope === "daily" ? todayDistractions : weekDistractions;
    else if (ch.metric_type === "screen_time_logs") progress = ch.scope === "daily" ? todayScreenLogs : weekScreenLogs;
    else if (ch.metric_type === "streak_days") progress = streaks.current;

    const completed = progress >= ch.target_value;
    const prev = ucMap.get(`${ch.id}:${periodKey}`);
    if (completed) xpEarned += ch.xp_reward;

    await supabase.from("user_challenges").upsert(
      {
        user_id: userId,
        challenge_id: ch.id,
        period_key: periodKey,
        current_progress: Math.min(progress, ch.target_value),
        target_value: ch.target_value,
        completed,
        completed_at: completed ? prev?.completed_at ?? new Date().toISOString() : null,
      },
      { onConflict: "user_id,challenge_id,period_key" }
    );
  }

  // Evaluate Achievements
  for (const ach of achievements) {
    let met = false;
    if (ach.requirement_type === "focus_sessions") met = completedSessions.length >= ach.requirement_value;
    else if (ach.requirement_type === "recoveries") met = completedRecoveries.length >= ach.requirement_value;
    else if (ach.requirement_type === "distraction_logs") met = distractions.length >= ach.requirement_value;
    else if (ach.requirement_type === "streak_days") met = streaks.longest >= ach.requirement_value;
    else if (ach.requirement_type === "focus_minutes") met = totalFocusMinutes >= ach.requirement_value;

    if (met) {
      xpEarned += ach.xp_reward;
      if (!unlockedSet.has(ach.id)) {
        await supabase.from("user_achievements").upsert(
          {
            user_id: userId,
            achievement_id: ach.id,
            unlocked_at: new Date().toISOString(),
          },
          { onConflict: "user_id,achievement_id" }
        );
      }
    }
  }

  const levelInfo = levelFromXp(xpEarned);
  const lastActive = dailyTotals.size > 0 ? Array.from(dailyTotals.keys()).sort().at(-1) ?? null : null;

  await supabase.from("user_progress").upsert(
    {
      user_id: userId,
      total_xp: xpEarned,
      level: levelInfo.level,
      current_streak: streaks.current,
      longest_streak: streaks.longest,
      last_active_date: lastActive,
      total_focus_minutes: totalFocusMinutes,
      total_recoveries: completedRecoveries.length,
      personal_best_session_minutes: bestSessionMinutes,
      personal_best_daily_minutes: bestDailyMinutes,
    },
    { onConflict: "user_id" }
  );
}
