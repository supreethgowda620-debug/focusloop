"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Volume2,
  VolumeX,
  Trash2,
  Coffee,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { createFocusSessionAction, deleteFocusSessionAction } from "@/lib/actions/sessions";
import { createDistractionAction } from "@/lib/actions/distractions";
import {
  DISTRACTION_CATEGORIES,
  TIMER_PRESETS,
  TRIGGER_SOURCES,
} from "@/lib/constants";
import type { FocusSession, SessionMode } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/primitives";
import { formatClock, formatRelativeDate } from "@/lib/utils";

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.6);
    });
  } catch {
    // AudioContext blocked or unavailable
  }
}

export function FocusTimerClient({
  initialSessions,
  defaultFocusMinutes,
  defaultBreakMinutes,
  soundDefault,
}: {
  initialSessions: FocusSession[];
  defaultFocusMinutes: number;
  defaultBreakMinutes: number;
  soundDefault: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<SessionMode>("focus");
  const [plannedMinutes, setPlannedMinutes] = useState(defaultFocusMinutes || 25);
  const [secondsLeft, setSecondsLeft] = useState((defaultFocusMinutes || 25) * 60);
  const [running, setRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [subject, setSubject] = useState("Core Study");
  const [taskLabel, setTaskLabel] = useState("");
  const [notes, setNotes] = useState("");
  const [interruptionsCount, setInterruptionsCount] = useState(0);
  const [soundOn, setSoundOn] = useState(soundDefault);
  const [autoDetectSwitch, setAutoDetectSwitch] = useState(true);
  const [saving, setSaving] = useState(false);

  const startedAtRef = useRef<string | null>(null);
  const leftTabAtRef = useRef<number | null>(null);

  // Interruption modal state
  const [showInterruptModal, setShowInterruptModal] = useState(false);
  const [intCategory, setIntCategory] = useState("Social Media");
  const [intTrigger, setIntTrigger] = useState("Notification");
  const [intReason, setIntReason] = useState("");
  const [intDuration, setIntDuration] = useState(5);
  const [intSeverity, setIntSeverity] = useState(3);

  const totalSeconds = plannedMinutes * 60;
  const elapsedSeconds = Math.max(0, totalSeconds - secondsLeft);
  const progressRatio = totalSeconds > 0 ? elapsedSeconds / totalSeconds : 0;

  const radius = 122;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          if (soundOn) playChime();
          void handleFinish("completed", plannedMinutes);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, soundOn, plannedMinutes]);

  // Automatic tab-switch distraction detector during active focus sprints
  useEffect(() => {
    if (!running || mode !== "focus" || !autoDetectSwitch) {
      leftTabAtRef.current = null;
      return;
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        leftTabAtRef.current = Date.now();
      } else if (document.visibilityState === "visible" && leftTabAtRef.current) {
        const awaySec = Math.round((Date.now() - leftTabAtRef.current) / 1000);
        leftTabAtRef.current = null;
        if (awaySec >= 10) {
          const awayMins = Math.max(1, Math.round(awaySec / 60));
          setInterruptionsCount((c) => c + 1);
          void createDistractionAction({
            category: "Others",
            triggerSource: "Habit/Boredom",
            reason: `Auto-detected: left focus tab for ${awaySec >= 60 ? `${awayMins}m` : `${awaySec}s`}`,
            durationMinutes: awayMins,
            severity: awaySec >= 120 ? 4 : awaySec >= 45 ? 3 : 2,
            notes: `[auto:tab_switch] During ${subject || "study"} focus sprint`,
          }).then((res) => {
            if (res.success) {
              toast.warning(`Auto-logged tab switch (${awaySec >= 60 ? `${awayMins}m` : `${awaySec}s`} away).`);
              router.refresh();
            }
          });
        }
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [running, mode, autoDetectSwitch, subject, router]);

  function applyPreset(mins: number, targetMode: SessionMode = "focus") {
    setRunning(false);
    setHasStarted(false);
    startedAtRef.current = null;
    setMode(targetMode);
    setPlannedMinutes(mins);
    setSecondsLeft(mins * 60);
    setInterruptionsCount(0);
  }

  function handleStartPause() {
    if (!running) {
      if (!hasStarted) {
        startedAtRef.current = new Date().toISOString();
        setHasStarted(true);
      }
      setRunning(true);
    } else {
      setRunning(false);
    }
  }

  function handleReset() {
    setRunning(false);
    setHasStarted(false);
    startedAtRef.current = null;
    setSecondsLeft(plannedMinutes * 60);
    setInterruptionsCount(0);
  }

  async function handleFinish(status: "completed" | "interrupted", explicitMinutes?: number) {
    const mins = explicitMinutes ?? Math.max(1, Math.round(elapsedSeconds / 60));
    setSaving(true);
    const res = await createFocusSessionAction({
      subject: subject.trim() || "General Study",
      taskLabel: taskLabel.trim() || null,
      mode,
      plannedMinutes,
      actualMinutes: mins,
      status,
      interruptionsCount,
      startedAt: startedAtRef.current ?? new Date(Date.now() - mins * 60000).toISOString(),
      endedAt: new Date().toISOString(),
      notes: notes.trim() || null,
    });
    setSaving(false);

    if (!res.success) {
      toast.error(res.error ?? "Failed to save session.");
      return;
    }

    toast.success(
      status === "completed"
        ? `Session complete! Saved ${mins}m of ${mode === "focus" ? "focus" : "recovery break"}.`
        : `Session saved (${mins}m logged as interrupted).`
    );
    setHasStarted(false);
    startedAtRef.current = null;
    setInterruptionsCount(0);
    setNotes("");
    setSecondsLeft(plannedMinutes * 60);
    router.refresh();
  }

  async function handleLogInterruption(e: React.FormEvent) {
    e.preventDefault();
    if (intReason.trim().length < 3) {
      toast.error("Please briefly describe what pulled your attention.");
      return;
    }
    const res = await createDistractionAction({
      category: intCategory,
      triggerSource: intTrigger,
      reason: intReason.trim(),
      durationMinutes: Number(intDuration) || 5,
      severity: Number(intSeverity) || 3,
      notes: `Interrupted during ${subject || "study"} session`,
    });
    if (!res.success) {
      toast.error(res.error ?? "Failed to record interruption.");
      return;
    }
    setInterruptionsCount((c) => c + 1);
    setIntReason("");
    setShowInterruptModal(false);
    toast.success("Interruption logged. Resume when ready or launch Instant Rescue.");
    router.refresh();
  }

  async function handleDelete(id: string) {
    const res = await deleteFocusSessionAction(id);
    if (!res.success) toast.error(res.error ?? "Could not delete.");
    else {
      toast.success("Session removed.");
      router.refresh();
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Main Timer Stage */}
      <Card className="xl:col-span-7 flex flex-col items-center relative overflow-hidden">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-6">
          <div className="inline-flex rounded-xl bg-black/30 p-1 border border-white/[0.08]">
            {(
              [
                { id: "focus", label: "Focus" },
                { id: "break", label: "Short Break" },
                { id: "long_break", label: "Long Break" },
              ] as Array<{ id: SessionMode; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  applyPreset(
                    tab.id === "focus"
                      ? defaultFocusMinutes || 25
                      : tab.id === "break"
                        ? defaultBreakMinutes || 5
                        : 15,
                    tab.id
                  )
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  mode === tab.id
                    ? tab.id === "focus"
                      ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                      : "bg-pink-500/20 text-pink-200 border border-pink-400/30"
                    : "text-[#9e8894] hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoDetectSwitch((v) => !v)}
              className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                autoDetectSwitch
                  ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-200"
                  : "bg-white/[0.05] border-white/[0.08] text-[#9e8894]"
              }`}
              title="Automatically log a distraction if you leave this tab for 10+ seconds during a focus sprint"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${autoDetectSwitch ? "bg-emerald-300" : "bg-[#9e8894]"}`} />
              {autoDetectSwitch ? "Auto-Detect On" : "Auto-Detect Off"}
            </button>
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-[#b59ca9] hover:text-white px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.08] cursor-pointer"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5 text-cyan-300" /> : <VolumeX className="h-3.5 w-3.5" />}
              {soundOn ? "Chime On" : "Muted"}
            </button>
          </div>
        </div>

        {/* Circular SVG Ring */}
        <div className="relative flex items-center justify-center my-2">
          <svg width="284" height="284" viewBox="0 0 284 284" className="-rotate-90">
            <defs>
              <linearGradient id="timerRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={mode === "focus" ? "#22d3ee" : "#34d399"} />
                <stop offset="100%" stopColor={mode === "focus" ? "#ec4899" : "#22d3ee"} />
              </linearGradient>
            </defs>
            <circle
              cx="142"
              cy="142"
              r={radius}
              fill="none"
              stroke="rgba(255,220,235,0.08)"
              strokeWidth="12"
            />
            <circle
              cx="142"
              cy="142"
              r={radius}
              fill="none"
              stroke="url(#timerRingGrad)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-700 ease-linear"
              style={{
                filter:
                  running
                    ? "drop-shadow(0 0 12px rgba(34,211,238,0.45))"
                    : "none",
              }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <Badge variant={mode === "focus" ? "cyan" : "emerald"} className="mb-2">
              {mode === "focus" ? (
                <>
                  <Sparkles className="h-3 w-3" /> {running ? "Deep Focus Active" : "Ready to Focus"}
                </>
              ) : (
                <>
                  <Coffee className="h-3 w-3" /> Recovery Break
                </>
              )}
            </Badge>
            <span className="font-mono text-6xl font-bold tracking-tight tabular-nums text-white">
              {formatClock(secondsLeft)}
            </span>
            <p className="text-xs text-[#9e8894] mt-2 max-w-[180px] truncate">
              {subject || "Core Study"}
            </p>
            {interruptionsCount > 0 && (
              <span className="text-[11px] text-pink-300 mt-1">
                {interruptionsCount} interruption(s) logged
              </span>
            )}
          </div>
        </div>

        {/* Main Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <Button size="lg" onClick={handleStartPause} disabled={saving}>
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? "Pause" : hasStarted ? "Resume" : "Start Session"}
          </Button>
          <Button variant="secondary" size="lg" onClick={handleReset} disabled={saving}>
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
          {hasStarted && mode === "focus" && (
            <Button
              variant="magenta"
              size="lg"
              onClick={() => {
                setRunning(false);
                setShowInterruptModal(true);
              }}
            >
              <AlertTriangle className="h-4 w-4" />
              Got Distracted?
            </Button>
          )}
        </div>

        {hasStarted && (
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
            <Button
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => handleFinish("completed")}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Finish & Save Now
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => handleFinish("interrupted")}
            >
              Save as Interrupted
            </Button>
          </div>
        )}

        {/* Presets & Custom Duration */}
        <div className="w-full mt-8 pt-6 border-t border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-xs font-medium text-[#b8a1ae]">Quick Presets</p>
            <div className="flex items-center gap-2">
              <Label htmlFor="custom-min" className="mb-0 text-[11px]">Custom (min):</Label>
              <Input
                id="custom-min"
                type="number"
                min={1}
                max={180}
                value={plannedMinutes}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(180, Number(e.target.value) || 25));
                  if (!running && !hasStarted) {
                    setPlannedMinutes(val);
                    setSecondsLeft(val * 60);
                  }
                }}
                className="w-20 h-8 text-xs font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {TIMER_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p.minutes, "focus")}
                className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                  mode === "focus" && plannedMinutes === p.minutes
                    ? "border-cyan-400/40 bg-cyan-500/12 text-white"
                    : "border-white/[0.08] bg-black/20 text-[#b8a1ae] hover:border-white/[0.2]"
                }`}
              >
                <p className="text-sm font-mono font-semibold text-white">{p.minutes}m</p>
                <p className="text-[11px] font-medium mt-0.5">{p.label}</p>
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Session Details & History */}
      <div className="xl:col-span-5 space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Session Context</CardTitle>
            <CardDescription>Tag what you&apos;re studying so analytics stay meaningful</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div>
              <Label htmlFor="timer-subject">Subject / Course</Label>
              <Input
                id="timer-subject"
                placeholder="e.g., Data Structures, DBMS"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="timer-task">Specific task (optional)</Label>
              <Input
                id="timer-task"
                placeholder="e.g., Solve 5 dynamic programming questions"
                value={taskLabel}
                onChange={(e) => setTaskLabel(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="timer-notes">Session notes (optional)</Label>
              <Textarea
                id="timer-notes"
                placeholder="Environment cues, phone placement, or quick reflections..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Sessions</CardTitle>
            <CardDescription>Automatically synced to your PostgreSQL account</CardDescription>
          </CardHeader>
          <CardContent>
            {initialSessions.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="No saved sessions yet"
                description="Complete your first timer sprint to start building your streak and Focus Forecast."
              />
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {initialSessions.slice(0, 12).map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-white/[0.08] bg-black/25 px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {s.subject}
                        {s.task_label ? <span className="text-[#9e8894]"> — {s.task_label}</span> : null}
                      </p>
                      <p className="text-[11px] text-[#9e8894] mt-0.5 font-mono">
                        {s.actual_minutes}m / {s.planned_minutes}m • {s.interruptions_count} intr. • {formatRelativeDate(s.started_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {s.notes?.startsWith("[auto:") && (
                        <Badge variant="cyan">auto</Badge>
                      )}
                      <Badge variant={s.status === "completed" ? "emerald" : "amber"}>
                        {s.status}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id)}
                        className="p-1.5 text-[#8d7482] hover:text-rose-300 rounded-lg hover:bg-rose-500/10 cursor-pointer"
                        aria-label="Delete session"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Interruption Modal */}
      {showInterruptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">Record Interruption</h3>
                <p className="text-xs text-[#a58d9a] mt-0.5">
                  Timer paused. Logging the exact trigger trains self-awareness.
                </p>
              </div>
              <Badge variant="magenta">Live Log</Badge>
            </div>

            <form onSubmit={handleLogInterruption} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Category</Label>
                  <Select value={intCategory} onChange={(e) => setIntCategory(e.target.value)}>
                    {DISTRACTION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Trigger</Label>
                  <Select value={intTrigger} onChange={(e) => setIntTrigger(e.target.value)}>
                    {TRIGGER_SOURCES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </Select>
                </div>
              </div>

              <div>
                <Label>Why did focus break?</Label>
                <Input
                  placeholder="e.g., Checked Instagram reels after group notification"
                  value={intReason}
                  onChange={(e) => setIntReason(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Minutes lost</Label>
                  <Input
                    type="number"
                    min={1}
                    max={120}
                    value={intDuration}
                    onChange={(e) => setIntDuration(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Severity (1–5)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={intSeverity}
                    onChange={(e) => setIntSeverity(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setShowInterruptModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="magenta">
                  Save & Continue
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
