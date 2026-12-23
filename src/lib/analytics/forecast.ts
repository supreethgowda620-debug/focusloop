import type { DistractionRecord, FocusSession } from "../types";
import { buildHourlyProfile } from "./engine";

export interface ForecastWindow {
  windowLabel: string;
  startHour: number;
  endHour: number;
  riskLevel: "low" | "moderate" | "elevated" | "insufficient";
  score: number; // 0-100 predicted focus readiness (rule-based)
  focusMinutesRecorded: number;
  distractionsRecorded: number;
  recommendedTask: string;
  explanation: string;
}

export interface ScheduleSuggestion {
  timeBlock: string;
  activity: string;
  durationMinutes: number;
  confidence: "Data-backed" | "Moderate sample" | "Starter baseline";
  reason: string;
}

export interface FocusForecastResult {
  confidenceLabel: "Strong history" | "Emerging pattern" | "Limited data";
  sampleSize: { sessions: number; distractions: number };
  bestFocusWindow: ForecastWindow | null;
  highRiskWindow: ForecastWindow | null;
  windows: ForecastWindow[];
  suggestedSchedule: ScheduleSuggestion[];
  disclaimer: string;
}

const DAY_WINDOWS = [
  { label: "Early Morning", start: 6, end: 9 },
  { label: "Mid Morning", start: 9, end: 12 },
  { label: "Early Afternoon", start: 12, end: 15 },
  { label: "Late Afternoon", start: 15, end: 18 },
  { label: "Evening", start: 18, end: 21 },
  { label: "Night", start: 21, end: 24 },
];

export function generateFocusForecast(
  sessions: FocusSession[],
  distractions: DistractionRecord[]
): FocusForecastResult {
  const focusSessions = sessions.filter((s) => s.mode === "focus" && s.status !== "cancelled");
  const totalSamples = focusSessions.length + distractions.length;

  const confidenceLabel: FocusForecastResult["confidenceLabel"] =
    totalSamples >= 12 ? "Strong history" : totalSamples >= 4 ? "Emerging pattern" : "Limited data";

  const hourly = buildHourlyProfile(sessions, distractions);

  const windows: ForecastWindow[] = DAY_WINDOWS.map((w) => {
    const slice = hourly.filter((h) => h.hour >= w.start && h.hour < w.end);
    const focusMinutes = slice.reduce((a, b) => a + b.focusMinutes, 0);
    const distCount = slice.reduce((a, b) => a + b.distractions, 0);
    const distMinutes = slice.reduce((a, b) => a + b.distractionMinutes, 0);
    const totalActivity = focusMinutes + distMinutes;

    if (totalActivity === 0 && distCount === 0) {
      return {
        windowLabel: `${w.label} (${String(w.start).padStart(2, "0")}:00–${String(w.end).padStart(2, "0")}:00)`,
        startHour: w.start,
        endHour: w.end,
        riskLevel: "insufficient",
        score: 0,
        focusMinutesRecorded: 0,
        distractionsRecorded: 0,
        recommendedTask: "No historical data yet",
        explanation:
          "No study sessions or distractions have been logged in this window yet, so FocusLoop cannot score it from history.",
      };
    }

    const rawRatio = totalActivity > 0 ? focusMinutes / totalActivity : 0;
    // Slight penalty for repeated distraction frequency
    const score = Math.max(8, Math.min(98, Math.round(rawRatio * 100 - distCount * 4 + (focusMinutes > 40 ? 6 : 0))));
    const riskLevel: ForecastWindow["riskLevel"] =
      score >= 70 ? "low" : score >= 45 ? "moderate" : "elevated";

    const recommendedTask =
      riskLevel === "low"
        ? "Deep analytical work, problem sets, or exam prep"
        : riskLevel === "moderate"
          ? "Short 20–25m sprints with phone in another room"
          : "Light review, flashcards, or scheduled break window";

    const explanation =
      `Based on ${focusMinutes}m of recorded focus and ${distCount} distraction log(s) (${distMinutes}m lost) ` +
      `between ${String(w.start).padStart(2, "0")}:00 and ${String(w.end).padStart(2, "0")}:00.`;

    return {
      windowLabel: `${w.label} (${String(w.start).padStart(2, "0")}:00–${String(w.end).padStart(2, "0")}:00)`,
      startHour: w.start,
      endHour: w.end,
      riskLevel,
      score,
      focusMinutesRecorded: focusMinutes,
      distractionsRecorded: distCount,
      recommendedTask,
      explanation,
    };
  });

  const scored = windows.filter((w) => w.riskLevel !== "insufficient");
  const bestFocusWindow = scored.length > 0 ? [...scored].sort((a, b) => b.score - a.score)[0] : null;
  const highRiskWindow =
    scored.length > 0
      ? [...scored].sort((a, b) => b.distractionsRecorded - a.distractionsRecorded || a.score - b.score)[0]
      : null;

  const conf: ScheduleSuggestion["confidence"] =
    totalSamples >= 12 ? "Data-backed" : totalSamples >= 4 ? "Moderate sample" : "Starter baseline";

  const suggestedSchedule: ScheduleSuggestion[] = [];

  if (bestFocusWindow) {
    suggestedSchedule.push({
      timeBlock: `${String(bestFocusWindow.startHour).padStart(2, "0")}:00 – ${String(bestFocusWindow.startHour + 1).padStart(2, "0")}:30`,
      activity: "Primary Deep Work Block",
      durationMinutes: 45,
      confidence: conf,
      reason: `Highest historical focus readiness (${bestFocusWindow.score}/100) with ${bestFocusWindow.focusMinutesRecorded}m completed and ${bestFocusWindow.distractionsRecorded} interruption(s).`,
    });
  } else {
    suggestedSchedule.push({
      timeBlock: "09:00 – 09:25",
      activity: "Calibration Focus Sprint",
      durationMinutes: 25,
      confidence: "Starter baseline",
      reason: "Starter suggestion only — not yet personalized. Complete a few sessions so future plans reflect your actual patterns.",
    });
  }

  suggestedSchedule.push({
    timeBlock: "Mid-session transition",
    activity: "Screen-Free Active Reset",
    durationMinutes: 5,
    confidence: "Starter baseline",
    reason: "A 5-minute physical break helps maintain dopamine steadiness without switching to scrolling feeds.",
  });

  if (highRiskWindow && highRiskWindow.distractionsRecorded > 0) {
    suggestedSchedule.push({
      timeBlock: `${String(highRiskWindow.startHour).padStart(2, "0")}:00 – ${String(highRiskWindow.endHour).padStart(2, "0")}:00`,
      activity: "Guarded Micro-Sprints (DND On)",
      durationMinutes: 15,
      confidence: conf,
      reason: `Historically elevated distraction risk (${highRiskWindow.distractionsRecorded} logged interruption(s)). Use 15m sprints or reserve for light revision.`,
    });
  }

  return {
    confidenceLabel,
    sampleSize: { sessions: focusSessions.length, distractions: distractions.length },
    bestFocusWindow,
    highRiskWindow,
    windows,
    suggestedSchedule,
    disclaimer:
      "Focus Forecast uses transparent rule-based analysis of your historical records. It highlights recurring tendencies — never guaranteed predictions.",
  };
}
