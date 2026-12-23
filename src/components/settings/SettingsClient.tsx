"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Database, Trash2, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { clearDemoDataAction, updateProfileAction } from "@/lib/actions/profile";
import type { Profile } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function SettingsClient({
  profile,
  email,
  demoRecordCount,
}: {
  profile: Profile | null;
  email: string;
  demoRecordCount: number;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(profile?.full_name ?? "Student");
  const [academicFocus, setAcademicFocus] = useState(profile?.academic_focus ?? "Computer Science");
  const [studyGoalMinutes, setStudyGoalMinutes] = useState(profile?.study_goal_minutes ?? 120);
  const [dailyScreenLimitMinutes, setDailyScreenLimitMinutes] = useState(profile?.daily_screen_limit_minutes ?? 240);
  const [preferredFocusMinutes, setPreferredFocusMinutes] = useState(profile?.preferred_focus_minutes ?? 25);
  const [preferredBreakMinutes, setPreferredBreakMinutes] = useState(profile?.preferred_break_minutes ?? 5);
  const [timezone, setTimezone] = useState(profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC");
  const [soundEnabled, setSoundEnabled] = useState(profile?.sound_enabled ?? true);

  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfileAction({
      fullName,
      academicFocus,
      studyGoalMinutes: Number(studyGoalMinutes),
      dailyScreenLimitMinutes: Number(dailyScreenLimitMinutes),
      preferredFocusMinutes: Number(preferredFocusMinutes),
      preferredBreakMinutes: Number(preferredBreakMinutes),
      timezone,
      soundEnabled,
    });
    setSaving(false);

    if (!res.success) toast.error(res.error ?? "Failed to save settings.");
    else {
      toast.success("Settings updated.");
      router.refresh();
    }
  }

  async function handleLoadDemo() {
    setSeeding(true);
    try {
      const resp = await fetch("/api/seed-demo", { method: "POST" });
      const data = await resp.json();
      if (!resp.ok) {
        toast.error(data.error ?? "Failed to load demo dataset.");
      } else {
        toast.success(data.message ?? "Demo dataset loaded!");
        router.refresh();
      }
    } catch {
      toast.error("Network error while loading demo dataset.");
    } finally {
      setSeeding(false);
    }
  }

  async function handleClearDemo() {
    setClearing(true);
    const res = await clearDemoDataAction();
    setClearing(false);
    if (!res.success) toast.error(res.error ?? "Failed to clear demo records.");
    else {
      toast.success(res.message ?? "Demo records removed.");
      router.refresh();
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Card className="lg:col-span-7">
        <CardHeader>
          <CardTitle>Student Profile & Goals</CardTitle>
          <CardDescription>Signed in as {email || "Not connected"}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="set-name">Full name</Label>
                <Input id="set-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="set-focus">Major / academic focus</Label>
                <Input id="set-focus" value={academicFocus} onChange={(e) => setAcademicFocus(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="set-goal">Daily study goal (minutes)</Label>
                <Input
                  id="set-goal"
                  type="number"
                  min={15}
                  max={720}
                  value={studyGoalMinutes}
                  onChange={(e) => setStudyGoalMinutes(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="set-limit">Daily screen-time target (minutes)</Label>
                <Input
                  id="set-limit"
                  type="number"
                  min={30}
                  max={960}
                  value={dailyScreenLimitMinutes}
                  onChange={(e) => setDailyScreenLimitMinutes(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="set-pref-f">Default focus (min)</Label>
                <Input
                  id="set-pref-f"
                  type="number"
                  min={5}
                  max={120}
                  value={preferredFocusMinutes}
                  onChange={(e) => setPreferredFocusMinutes(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="set-pref-b">Default break (min)</Label>
                <Input
                  id="set-pref-b"
                  type="number"
                  min={1}
                  max={30}
                  value={preferredBreakMinutes}
                  onChange={(e) => setPreferredBreakMinutes(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="set-tz">Timezone</Label>
                <Input id="set-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#e6dce1] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="accent-cyan-400 h-4 w-4 rounded"
              />
              Play harmonic chime when a focus sprint completes
            </label>

            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Preferences
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="lg:col-span-5 space-y-5">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Optional Demo Dataset</CardTitle>
              <Badge variant={demoRecordCount > 0 ? "amber" : "default"}>
                {demoRecordCount} demo rows
              </Badge>
            </div>
            <CardDescription>
              Clearly separated from your real records via <code className="font-mono text-cyan-200">is_demo = true</code>. Useful for quick college demonstrations.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button variant="outline" className="w-full" onClick={handleLoadDemo} disabled={seeding}>
              {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
              Load 7-Day Demo Dataset
            </Button>
            <Button variant="danger" className="w-full" onClick={handleClearDemo} disabled={clearing || demoRecordCount === 0}>
              {clearing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Clear All Demo Records
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Export Your Data</CardTitle>
            <CardDescription>Download your personal records as CSV anytime</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <a href="/api/export?type=sessions" className="block">
              <Button variant="secondary" className="w-full justify-start">
                <Download className="h-4 w-4 text-cyan-300" /> Focus Sessions CSV
              </Button>
            </a>
            <a href="/api/export?type=distractions" className="block">
              <Button variant="secondary" className="w-full justify-start">
                <Download className="h-4 w-4 text-pink-300" /> Distraction Journal CSV
              </Button>
            </a>
            <a href="/api/export?type=screentime" className="block">
              <Button variant="secondary" className="w-full justify-start">
                <Download className="h-4 w-4 text-amber-300" /> Screen Time CSV
              </Button>
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
