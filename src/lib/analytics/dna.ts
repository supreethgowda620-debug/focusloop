import type { DistractionRecord, FocusSession, RecoveryOutcome } from "../types";
import { buildCategoryDistribution, buildHourlyProfile } from "./engine";
import { safePercent } from "../utils";

export interface DistractionDNAProfile {
  hasEnoughData: boolean;
  archetype: {
    name: string;
    subtitle: string;
    description: string;
    strength: string;
    watchOut: string;
    accent: "cyan" | "magenta" | "emerald" | "amber";
  };
  signatureCode: string;
  topCategory: { name: string; percentage: number; count: number; minutes: number } | null;
  topTrigger: { name: string; percentage: number; count: number } | null;
  peakPeriod: { label: string; count: number; percentage: number } | null;
  recurringKeywords: Array<{ word: string; count: number }>;
  radarMetrics: Array<{ axis: string; score: number; fullMark: 100 }>;
  periodBreakdown: Array<{ period: string; distractions: number; focusMinutes: number }>;
  recoveryResilience: number;
  avgSeverity: number;
}

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "into", "just", "was",
  "were", "have", "had", "been", "after", "before", "when", "what", "while",
  "about", "out", "check", "checked", "opened", "open", "went", "got", "too",
  "very", "some", "my", "our", "your", "their", "while", "during", "study",
  "studying", "because", "then", "also", "more", "minutes", "minute",
]);

function bucketPeriod(hour: number): string {
  if (hour >= 5 && hour < 12) return "Morning (05–12)";
  if (hour >= 12 && hour < 17) return "Afternoon (12–17)";
  if (hour >= 17 && hour < 21) return "Evening (17–21)";
  return "Late Night (21–05)";
}

export function generateDistractionDNA(
  sessions: FocusSession[],
  distractions: DistractionRecord[],
  recoveries: RecoveryOutcome[]
): DistractionDNAProfile {
  const hasEnoughData = distractions.length >= 2 || sessions.length >= 2;
  const catDist = buildCategoryDistribution(distractions);
  const topCatSlice = catDist[0] ?? null;

  // Trigger source ranking
  const triggerCounts = new Map<string, number>();
  const periodDist = new Map<string, number>([
    ["Morning (05–12)", 0],
    ["Afternoon (12–17)", 0],
    ["Evening (17–21)", 0],
    ["Late Night (21–05)", 0],
  ]);
  const periodFocus = new Map<string, number>([
    ["Morning (05–12)", 0],
    ["Afternoon (12–17)", 0],
    ["Evening (17–21)", 0],
    ["Late Night (21–05)", 0],
  ]);

  const keywordCounts = new Map<string, number>();
  let severitySum = 0;

  for (const d of distractions) {
    triggerCounts.set(d.trigger_source, (triggerCounts.get(d.trigger_source) ?? 0) + 1);
    const period = bucketPeriod(new Date(d.occurred_at).getHours());
    periodDist.set(period, (periodDist.get(period) ?? 0) + 1);
    severitySum += d.severity;

    const words = `${d.reason} ${d.notes ?? ""}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
    for (const w of words) {
      keywordCounts.set(w, (keywordCounts.get(w) ?? 0) + 1);
    }
  }

  for (const s of sessions) {
    if (s.mode !== "focus" || s.status === "cancelled") continue;
    const period = bucketPeriod(new Date(s.started_at).getHours());
    periodFocus.set(period, (periodFocus.get(period) ?? 0) + s.actual_minutes);
  }

  const topTriggerEntry = Array.from(triggerCounts.entries()).sort((a, b) => b[1] - a[1])[0];
  const topTrigger = topTriggerEntry
    ? {
        name: topTriggerEntry[0],
        count: topTriggerEntry[1],
        percentage: safePercent(topTriggerEntry[1], distractions.length),
      }
    : null;

  const peakPeriodEntry = Array.from(periodDist.entries()).sort((a, b) => b[1] - a[1])[0];
  const peakPeriod =
    peakPeriodEntry && peakPeriodEntry[1] > 0
      ? {
          label: peakPeriodEntry[0],
          count: peakPeriodEntry[1],
          percentage: safePercent(peakPeriodEntry[1], distractions.length),
        }
      : null;

  const recurringKeywords = Array.from(keywordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  const avgSeverity =
    distractions.length > 0 ? Math.round((severitySum / distractions.length) * 10) / 10 : 0;

  // Radar dimensions (0-100)
  const focusOnly = sessions.filter((s) => s.mode === "focus" && s.status !== "cancelled");
  const completedCount = focusOnly.filter((s) => s.status === "completed").length;
  const followThrough = focusOnly.length > 0 ? Math.round((completedCount / focusOnly.length) * 100) : 0;

  const completedRecoveries = recoveries.filter((r) => r.status === "completed");
  const resumedCount = completedRecoveries.filter((r) => r.resumed_focus).length;
  const recoveryResilience =
    completedRecoveries.length > 0 ? Math.round((resumedCount / completedRecoveries.length) * 100) : 0;

  const notificationHits = triggerCounts.get("Notification") ?? 0;
  const peerHits = triggerCounts.get("Peer/Message") ?? 0;
  const impulseHits = (triggerCounts.get("Habit/Boredom") ?? 0) + (triggerCounts.get("Curiosity") ?? 0);
  const fatigueHits = triggerCounts.get("Fatigue") ?? 0;

  const dTotal = Math.max(1, distractions.length);
  const notificationShield = distractions.length > 0 ? Math.max(10, Math.round(100 - ((notificationHits + peerHits) / dTotal) * 100)) : 0;
  const impulseResistance = distractions.length > 0 ? Math.max(10, Math.round(100 - (impulseHits / dTotal) * 100)) : 0;
  const staminaScore = distractions.length > 0 ? Math.max(10, Math.round(100 - (fatigueHits / dTotal) * 100)) : 0;
  const awarenessScore = Math.min(100, distractions.length * 14);

  const radarMetrics = [
    { axis: "Follow-Through", score: followThrough, fullMark: 100 as const },
    { axis: "Recovery Bounce", score: recoveryResilience, fullMark: 100 as const },
    { axis: "Ping Shield", score: notificationShield, fullMark: 100 as const },
    { axis: "Impulse Guard", score: impulseResistance, fullMark: 100 as const },
    { axis: "Energy Stamina", score: staminaScore, fullMark: 100 as const },
    { axis: "Self-Awareness", score: awarenessScore, fullMark: 100 as const },
  ];

  // Determine Focus Archetype deterministically from real user records
  let archetype: DistractionDNAProfile["archetype"] = {
    name: "Emerging Mapper",
    subtitle: "Calibrating your cognitive fingerprint",
    description:
      "Log a few focus sessions and distraction reasons so FocusLoop can accurately classify your personal focus archetype.",
    strength: "Showing up to build awareness early.",
    watchOut: "Not enough records yet for reliable clustering.",
    accent: "cyan",
  };

  if (hasEnoughData) {
    if (followThrough >= 78 && recoveryResilience >= 60) {
      archetype = {
        name: "Resilient Deep Diver",
        subtitle: "High completion & fast recovery loops",
        description:
          "You sustain structured study blocks consistently and bounce back quickly when interruptions occur.",
        strength: "Reliable follow-through on planned sprints.",
        watchOut: "Protect late-day energy so fatigue doesn't sneak in.",
        accent: "emerald",
      };
    } else if (topTrigger?.name === "Notification" || topTrigger?.name === "Peer/Message") {
      archetype = {
        name: "Ping-Sensitive Sprinter",
        subtitle: "External alerts are the main focus leak",
        description:
          "Your attention stays strong until external pings or group messages break your mental context.",
        strength: "High motivation once your device is quiet.",
        watchOut: "Rapid context switching after replying to quick texts.",
        accent: "cyan",
      };
    } else if (topTrigger?.name === "Habit/Boredom" || topCatSlice?.name === "Social Media") {
      archetype = {
        name: "Dopamine Drifter",
        subtitle: "Autopilot loops during friction moments",
        description:
          "When study material feels slow or repetitive, muscle memory opens short-form feeds or tabs.",
        strength: "Quick self-recognition once habits are logged.",
        watchOut: "Five-minute check-ins stretching past 20 minutes.",
        accent: "magenta",
      };
    } else if (topTrigger?.name === "Fatigue" || (peakPeriod && peakPeriod.label.includes("Late Night"))) {
      archetype = {
        name: "Evening Fatigue Cycler",
        subtitle: "Late-day willpower dips trigger scrolling",
        description:
          "Distractions cluster when cognitive energy runs low late in the evening or after long screen stretches.",
        strength: "Capable of strong output during rested daytime windows.",
        watchOut: "Trying to force heavy analytical work when tired.",
        accent: "amber",
      };
    } else {
      archetype = {
        name: "Adaptive Student Builder",
        subtitle: "Mixed triggers with steady momentum",
        description:
          "Your distractions come from varied sources rather than one dominant leak. Structured breaks keep you balanced.",
        strength: "Flexible across different study environments.",
        watchOut: "Unstructured breaks without a clear return cue.",
        accent: "cyan",
      };
    }
  }

  // Build readable signature code from hourly + category fingerprint
  const hourly = buildHourlyProfile(sessions, distractions);
  const topFocusHour = hourly.sort((a, b) => b.focusMinutes - a.focusMinutes)[0];
  const catCode = topCatSlice ? topCatSlice.name.slice(0, 2).toUpperCase() : "XX";
  const trigCode = topTrigger ? topTrigger.name.slice(0, 2).toUpperCase() : "00";
  const hrCode = topFocusHour && topFocusHour.focusMinutes > 0 ? String(topFocusHour.hour).padStart(2, "0") : "--";
  const signatureCode = `FL-${catCode}-${trigCode}-H${hrCode}`;

  const periodBreakdown = Array.from(periodDist.keys()).map((period) => ({
    period: period.split(" ")[0],
    distractions: periodDist.get(period) ?? 0,
    focusMinutes: periodFocus.get(period) ?? 0,
  }));

  return {
    hasEnoughData,
    archetype,
    signatureCode,
    topCategory: topCatSlice
      ? {
          name: topCatSlice.name,
          percentage: topCatSlice.percentage,
          count: topCatSlice.count,
          minutes: topCatSlice.value,
        }
      : null,
    topTrigger,
    peakPeriod,
    recurringKeywords,
    radarMetrics,
    periodBreakdown,
    recoveryResilience,
    avgSeverity,
  };
}
