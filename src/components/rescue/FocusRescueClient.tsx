"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LifeBuoy,
  Wind,
  CheckCircle2,
  ArrowRight,
  Timer,
  Sparkles,
  Play,
  Square,
  ListChecks,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { DISTRACTION_CATEGORIES, TRIGGER_SOURCES } from "@/lib/constants";
import { recommendRecoveryActivities } from "@/lib/analytics/rescue";
import { createDistractionAction } from "@/lib/actions/distractions";
import { logRecoveryOutcomeAction } from "@/lib/actions/rescue";
import type {
  DistractionCategory,
  RecoveryActivity,
  RecoveryOutcome,
  TriggerSource,
} from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/primitives";
import { formatRelativeDate } from "@/lib/utils";

const BREATH_PHASES = [
  { label: "Inhale", seconds: 4, scale: "scale-110" },
  { label: "Hold", seconds: 4, scale: "scale-110" },
  { label: "Exhale", seconds: 4, scale: "scale-90" },
  { label: "Rest", seconds: 4, scale: "scale-90" },
];

export function FocusRescueClient({
  activities,
  recentOutcomes,
}: {
  activities: RecoveryActivity[];
  recentOutcomes: RecoveryOutcome[];
}) {
  const router = useRouter();
  const [step, setStep] = useState<"capture" | "recover" | "done">("capture");
  const [category, setCategory] = useState<DistractionCategory>("Social Media");
  const [trigger, setTrigger] = useState<TriggerSource>("Notification");
  const [reason, setReason] = useState("");
  const [durationLost, setDurationLost] = useState(5);
  const [loggedDistractionId, setLoggedDistractionId] = useState<string | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [rating, setRating] = useState(4);
  const [resumedFocus, setResumedFocus] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recoveryStartMs, setRecoveryStartMs] = useState<number>(Date.now());
  const [microTask, setMicroTask] = useState("");

  // Guided breathing timer state
  const [breathingActive, setBreathingActive] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseSec, setPhaseSec] = useState(4);
  const [cyclesDone, setCyclesDone] = useState(0);

  useEffect(() => {
    if (!breathingActive) return;
    const id = window.setInterval(() => {
      setPhaseSec((prev) => {
        if (prev <= 1) {
          setPhaseIdx((p) => {
            const next = (p + 1) % BREATH_PHASES.length;
            if (next === 0) setCyclesDone((c) => c + 1);
            return next;
          });
          return 4;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathingActive]);

  const recommendations = useMemo(
    () => recommendRecoveryActivities(activities, category, trigger, reason),
    [activities, category, trigger, reason]
  );

  const activeRec =
    recommendations.find((r) => r.activity.id === selectedActivityId) ?? recommendations[0] ?? null;

  const successCount = recentOutcomes.filter((o) => o.resumed_focus).length;
  const successRate =
    recentOutcomes.length > 0 ? Math.round((successCount / recentOutcomes.length) * 100) : 0;

  async function handleStartRescue(e: React.FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 3) {
      toast.error("Briefly describe what pulled your attention.");
      return;
    }
    setSaving(true);
    const res = await createDistractionAction({
      category,
      triggerSource: trigger,
      reason: reason.trim(),
      durationMinutes: Number(durationLost) || 5,
      severity: 3,
      notes: "Captured via Instant Focus Rescue",
    });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error ?? "Failed to record distraction.");
      return;
    }

    setLoggedDistractionId(res.data?.id ?? null);
    setSelectedActivityId(recommendations[0]?.activity.id ?? null);
    setRecoveryStartMs(Date.now());
    setStep("recover");
    toast.success("Logged. Here is your tailored recovery reset.");
    router.refresh();
  }

  async function handleCompleteRescue() {
    if (!activeRec) return;
    setSaving(true);
    const elapsedSec = Math.max(10, Math.round((Date.now() - recoveryStartMs) / 1000));
    const res = await logRecoveryOutcomeAction({
      distractionId: loggedDistractionId,
      activityId: activeRec.activity.id,
      reasonSummary: reason.trim() || `${category} (${trigger})`,
      recommendedAction: activeRec.activity.title,
      status: "completed",
      resumedFocus,
      effectivenessRating: rating,
      recoverySeconds: elapsedSec,
      notes: microTask.trim() ? `Next tiny step: ${microTask.trim()}` : null,
    });
    setSaving(false);
    setBreathingActive(false);

    if (!res.success) {
      toast.error(res.error ?? "Could not save recovery outcome.");
      return;
    }
    toast.success("Recovery recorded! Nice bounce-back.");
    setStep("done");
    router.refresh();
  }

  function resetFlow() {
    setStep("capture");
    setReason("");
    setMicroTask("");
    setLoggedDistractionId(null);
    setCyclesDone(0);
    setBreathingActive(false);
  }

  const currentPhase = BREATH_PHASES[phaseIdx];

  return (
    <div className="space-y-6">
      {/* Recovery Stats Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <p className="text-xs text-[#a58d9a]">Recovery Success Rate</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-emerald-300 mt-1">
            {successRate}%
          </p>
          <p className="text-[11px] text-[#9e8894] mt-1">Resumed focus after reset</p>
        </Card>
        <Card>
          <p className="text-xs text-[#a58d9a]">Completed Resets</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-white mt-1">
            {recentOutcomes.filter((r) => r.status === "completed").length}
          </p>
          <p className="text-[11px] text-[#9e8894] mt-1">Tracked in PostgreSQL</p>
        </Card>
        <Card>
          <p className="text-xs text-[#a58d9a]">Average Reset Time</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-cyan-300 mt-1">
            {recentOutcomes.length > 0
              ? `${Math.round(recentOutcomes.reduce((a, b) => a + b.recovery_seconds, 0) / recentOutcomes.length)}s`
              : "—"}
          </p>
          <p className="text-[11px] text-[#9e8894] mt-1">Fast recovery protects study flow</p>
        </Card>
      </div>

      {/* Interactive Rescue Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 relative overflow-hidden">
          {step === "capture" && (
            <div className="space-y-5">
              <div>
                <Badge variant="magenta" className="mb-2">Step 1 of 2 • Diagnose</Badge>
                <h2 className="text-xl font-bold text-white">What just interrupted your focus?</h2>
                <p className="text-xs text-[#a58d9a] mt-1">
                  No judgment — naming the reason stops autopilot looping and picks the best recovery protocol.
                </p>
              </div>

              <form onSubmit={handleStartRescue} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <Label>Category</Label>
                    <Select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as DistractionCategory)}
                    >
                      {DISTRACTION_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label>Underlying Trigger</Label>
                    <Select
                      value={trigger}
                      onChange={(e) => setTrigger(e.target.value as TriggerSource)}
                    >
                      {TRIGGER_SOURCES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Exact reason</Label>
                  <Input
                    placeholder="e.g., Felt stuck on calculus proof and opened Instagram"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label>Approximate minutes spent distracted</Label>
                  <Input
                    type="number"
                    min={1}
                    max={120}
                    value={durationLost}
                    onChange={(e) => setDurationLost(Number(e.target.value))}
                  />
                </div>

                <Button type="submit" variant="magenta" size="lg" className="w-full" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <LifeBuoy className="h-4 w-4" />}
                  Generate Personalized Rescue Plan
                </Button>
              </form>
            </div>
          )}

          {step === "recover" && activeRec && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Badge variant="cyan" className="mb-1.5">Step 2 of 2 • Reset & Resume</Badge>
                  <h2 className="text-xl font-bold text-white">{activeRec.activity.title}</h2>
                </div>
                <Badge variant="emerald">{activeRec.matchScore}% Match</Badge>
              </div>

              <p className="text-xs text-cyan-100/90 bg-cyan-500/10 border border-cyan-400/20 rounded-xl p-3">
                {activeRec.whyThisFits}
              </p>

              {/* Alternative picks */}
              <div className="flex flex-wrap gap-2">
                {recommendations.slice(0, 3).map((rec) => (
                  <button
                    key={rec.activity.id}
                    type="button"
                    onClick={() => setSelectedActivityId(rec.activity.id)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all cursor-pointer ${
                      rec.activity.id === activeRec.activity.id
                        ? "border-cyan-400/45 bg-cyan-500/18 text-white"
                        : "border-white/[0.1] bg-white/[0.04] text-[#a58d9a] hover:text-white"
                    }`}
                  >
                    {rec.activity.title} ({rec.activity.duration_minutes}m)
                  </button>
                ))}
              </div>

              {/* Guided Breathing Widget */}
              <div className="rounded-2xl border border-white/[0.1] bg-black/30 p-5 flex flex-col sm:flex-row items-center gap-5">
                <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
                  <div
                    className={`absolute inset-0 rounded-full bg-gradient-to-br from-cyan-500/35 to-pink-500/35 border border-cyan-300/40 transition-transform duration-1000 ${
                      breathingActive ? currentPhase.scale : "scale-95"
                    }`}
                  />
                  <div className="relative text-center">
                    <p className="text-xs font-semibold text-cyan-200 uppercase tracking-wider">
                      {breathingActive ? currentPhase.label : "Ready"}
                    </p>
                    <p className="font-mono text-2xl font-bold text-white">
                      {breathingActive ? `${phaseSec}s` : "4-4-4"}
                    </p>
                  </div>
                </div>
                <div className="flex-1 space-y-2 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <Wind className="h-4 w-4 text-cyan-300" />
                    <p className="text-sm font-semibold text-white">Guided Box Breathing</p>
                  </div>
                  <p className="text-xs text-[#a58d9a]">
                    Complete 2–3 paced cycles to lower dopamine craving before re-entering deep study. Cycles finished: <strong className="text-white">{cyclesDone}</strong>
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setBreathingActive((v) => !v)}
                  >
                    {breathingActive ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {breathingActive ? "Pause Breathing" : "Start Guided Breath"}
                  </Button>
                </div>
              </div>

              {/* Action Steps */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#cbb9c3] flex items-center gap-1.5">
                  <ListChecks className="h-4 w-4 text-pink-300" />
                  Recovery Checklist
                </p>
                <ol className="space-y-2">
                  {activeRec.activity.instructions.map((ins, i) => (
                    <li
                      key={i}
                      className="text-xs text-[#dfd3d9] bg-black/20 border border-white/[0.07] rounded-xl px-3.5 py-2.5 flex items-start gap-2.5"
                    >
                      <span className="font-mono text-cyan-300 font-bold">{i + 1}.</span>
                      <span>{ins}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Micro-task splitter */}
              <div>
                <Label htmlFor="micro-step">Shrink your next study step (2-minute starter)</Label>
                <Textarea
                  id="micro-step"
                  placeholder="e.g., Open chapter 4 PDF and summarize just the first diagram."
                  value={microTask}
                  onChange={(e) => setMicroTask(e.target.value)}
                />
              </div>

              {/* Outcome rating */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/[0.08]">
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resumedFocus}
                    onChange={(e) => setResumedFocus(e.target.checked)}
                    className="accent-cyan-400 h-4 w-4 rounded"
                  />
                  Ready to resume focus right now
                </label>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#a58d9a]">Helpfulness:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className={`h-7 w-7 rounded-lg font-mono text-xs border cursor-pointer ${
                        rating === n
                          ? "bg-cyan-500/25 border-cyan-400/50 text-white"
                          : "bg-black/25 border-white/[0.1] text-[#9e8894]"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button size="lg" className="flex-1" onClick={handleCompleteRescue} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Log Recovery Complete
                </Button>
                <Button variant="ghost" size="lg" onClick={resetFlow}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {step === "done" && (
            <div className="py-8 text-center space-y-4">
              <div className="h-14 w-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300 mx-auto">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="text-2xl font-bold text-white">Focus Loop Restored</h2>
              <p className="text-xs text-[#bfa9b5] max-w-md mx-auto leading-relaxed">
                You turned a distraction into a recovery win and earned Focus Quest XP.
                {microTask ? ` Your tiny restart step: "${microTask}"` : " Jump straight back into a short 15 or 25-minute sprint."}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link href="/timer">
                  <Button size="lg">
                    <Timer className="h-4 w-4" />
                    Resume Focus Timer
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Button variant="secondary" size="lg" onClick={resetFlow}>
                  Start Another Rescue
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Recovery Outcomes History */}
        <Card className="lg:col-span-5 h-fit">
          <CardHeader>
            <CardTitle>Recovery Log</CardTitle>
            <CardDescription>Tracks which strategies actually bring your focus back</CardDescription>
          </CardHeader>
          <CardContent>
            {recentOutcomes.length === 0 ? (
              <EmptyState
                icon={<LifeBuoy className="h-5 w-5" />}
                title="No recoveries logged yet"
                description="Complete your first guided reset to start measuring bounce-back effectiveness."
              />
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {recentOutcomes.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-xl border border-white/[0.08] bg-black/25 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white truncate">{o.recommended_action}</p>
                      <Badge variant={o.resumed_focus ? "emerald" : "amber"}>
                        {o.resumed_focus ? "Resumed" : "Paused"}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#a58d9a] truncate">Trigger: {o.reason_summary}</p>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#8d7482]">
                      <span>{o.recovery_seconds}s reset {o.effectiveness_rating ? `• ${o.effectiveness_rating}/5` : ""}</span>
                      <span>{formatRelativeDate(o.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
