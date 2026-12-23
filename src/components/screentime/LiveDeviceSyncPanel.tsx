"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Copy,
  Check,
  RefreshCw,
  Monitor,
  ShieldCheck,
  Trash2,
  Loader2,
  Radio,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/primitives";
import { formatRelativeDate } from "@/lib/utils";

interface LiveAppSummary {
  appName: string;
  processName: string;
  category: string;
  totalSeconds: number;
  lastSeenAt: string;
}

interface LiveSwitchEvent {
  id: string;
  appName: string;
  processName: string;
  windowTitle: string;
  category: string;
  durationSeconds: number;
  timestamp: string;
}

interface LiveStatusPayload {
  connected: boolean;
  dateKey: string;
  lastHeartbeatAt: string | null;
  activeApp: string | null;
  activeProcess: string | null;
  activeWindowTitle: string | null;
  activeCategory: string | null;
  isIdle: boolean;
  totalSecondsToday: number;
  productiveSeconds: number;
  apps: LiveAppSummary[];
  recentEvents: LiveSwitchEvent[];
}

function formatSecs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

const COLLECTOR_CMD =
  'powershell -ExecutionPolicy Bypass -File "C:\\Users\\Supreeth\\Downloads\\iLoveZIP_Create\\focusloop\\scripts\\windows-collector.ps1"';

export function LiveDeviceSyncPanel({
  supabaseConfigured,
  compact = false,
}: {
  supabaseConfigured: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<LiveStatusPayload | null>(null);
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/device-sync", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as LiveStatusPayload;
      setStatus(json);
    } catch {
      // ignore transient network errors during poll
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
    const id = window.setInterval(() => void fetchStatus(), 4000);
    return () => window.clearInterval(id);
  }, [fetchStatus]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(COLLECTOR_CMD);
      setCopied(true);
      toast.success("Collector command copied. Paste it in PowerShell.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy failed — select the command manually.");
    }
  }

  async function handleSyncToDb() {
    setSyncing(true);
    try {
      const res = await fetch("/api/device-sync", { method: "PUT" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not sync to database.");
      } else {
        toast.success(data.message ?? "Live usage synced to database!");
        router.refresh();
      }
    } catch {
      toast.error("Sync failed.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleClearToday() {
    try {
      await fetch("/api/device-sync", { method: "DELETE" });
      toast.success("Today's live collector buffer cleared.");
      void fetchStatus();
    } catch {
      toast.error("Could not clear buffer.");
    }
  }

  const connected = Boolean(status?.connected);
  const apps = status?.apps ?? [];
  const totalSecs = status?.totalSecondsToday ?? 0;
  const prodPct = totalSecs > 0 ? Math.round(((status?.productiveSeconds ?? 0) / totalSecs) * 100) : 0;

  // Hide localhost-only collector banner on Vercel/phone when not streaming locally
  const isLocalHost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  if (!isLocalHost && !connected && apps.length === 0) {
    return null;
  }

  if (compact) {
    return (
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-cyan-400/20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center shrink-0">
            <Radio className={`h-4 w-4 ${connected ? "text-emerald-300 animate-pulse" : "text-[#9e8894]"}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">Live Windows Collector</span>
              <Badge variant={connected ? "emerald" : "default"}>
                {connected ? "LIVE" : "Offline"}
              </Badge>
            </div>
            <p className="text-[11px] text-[#a58d9a] truncate">
              {connected
                ? `Active: ${status?.activeApp ?? "—"} (${status?.activeCategory ?? "—"}) • ${formatSecs(totalSecs)} captured today`
                : "Run scripts/windows-collector.ps1 to stream real active-window screen time live."}
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={handleCopy}>
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy Collector Cmd"}
        </Button>
      </Card>
    );
  }

  return (
    <Card className="border-cyan-400/25 relative overflow-hidden">
      <div className="absolute -right-24 -top-24 h-56 w-56 rounded-full bg-cyan-500/12 blur-3xl pointer-events-none" />
      <CardHeader className="relative flex-col md:flex-row md:items-center md:justify-between gap-3 space-y-0">
        <div>
          <div className="flex items-center gap-2.5">
            <Monitor className="h-4 w-4 text-cyan-300" />
            <CardTitle>Live Windows Activity Collector</CardTitle>
            <Badge variant={connected ? "emerald" : "default"}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connected ? "bg-emerald-300 animate-pulse" : "bg-[#9e8894]"
                }`}
              />
              {connected ? "LIVE STREAMING" : "Waiting for Collector"}
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Streams real foreground app &amp; tab titles from your Windows PC every 3 seconds. No keystrokes, passwords, or screenshots.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {apps.length > 0 && (
            <Button size="sm" onClick={handleSyncToDb} disabled={syncing}>
              {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {supabaseConfigured ? "Sync Today to DB" : "Save Today to Log"}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={handleCopy}>
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied!" : "Copy Start Command"}
          </Button>
          {apps.length > 0 && (
            <Button variant="ghost" size="sm" onClick={handleClearToday} title="Reset today's live buffer">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="relative space-y-5">
        {/* Start Command Box */}
        {!connected && (
          <div className="rounded-xl border border-white/[0.1] bg-black/35 p-3.5 space-y-1.5">
            <p className="text-[11px] font-medium text-cyan-200 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Run this in a second PowerShell window while studying:
            </p>
            <code className="block text-[11px] font-mono text-[#e8dce2] break-all select-all">
              {COLLECTOR_CMD}
            </code>
          </div>
        )}

        {/* Current Active Window + KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="rounded-xl bg-black/30 border border-white/[0.08] p-3.5 md:col-span-2">
            <p className="text-[11px] text-[#9e8894] flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-cyan-300" />
              Currently Active Window
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <p className="text-lg font-bold text-white">
                {status?.activeApp ?? "No live window received yet"}
              </p>
              {status?.activeCategory && (
                <Badge
                  variant={
                    status.activeCategory === "Academic" || status.activeCategory === "Productivity"
                      ? "cyan"
                      : "magenta"
                  }
                >
                  {status.activeCategory}
                </Badge>
              )}
              {status?.isIdle && <Badge variant="amber">Idle</Badge>}
            </div>
            <p className="text-xs text-[#9e8894] mt-1 truncate">
              {status?.activeWindowTitle ?? "Start the PowerShell collector to see live window switching here."}
            </p>
          </div>

          <div className="rounded-xl bg-black/30 border border-white/[0.08] p-3.5 flex flex-col justify-between">
            <p className="text-[11px] text-[#9e8894]">Live Captured Today</p>
            <p className="text-2xl font-bold font-mono text-white mt-0.5">{formatSecs(totalSecs)}</p>
            <p className="text-[11px] text-cyan-200 mt-1">{prodPct}% productive / academic</p>
          </div>
        </div>

        {/* Live Per-App Breakdown & Recent Switches */}
        {apps.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#cbb9c3]">Today&apos;s Live Apps</p>
              {apps.slice(0, 7).map((app) => {
                const pct = totalSecs > 0 ? Math.round((app.totalSeconds / totalSecs) * 100) : 0;
                const isProd = app.category === "Academic" || app.category === "Productivity";
                return (
                  <div key={app.appName} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white truncate pr-2">
                        {app.appName}{" "}
                        <span className="text-[10.5px] text-[#9e8894]">({app.category})</span>
                      </span>
                      <span className="font-mono text-[#cbb9c3] shrink-0">
                        {formatSecs(app.totalSeconds)} ({pct}%)
                      </span>
                    </div>
                    <Progress value={pct} color={isProd ? "cyan" : "magenta"} />
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#cbb9c3]">Recent Window Switches</p>
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {(status?.recentEvents ?? []).slice(0, 8).map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg bg-black/25 border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{ev.appName}</p>
                      <p className="text-[10.5px] text-[#8d7482] truncate">{ev.windowTitle}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-mono text-cyan-200">{formatSecs(ev.durationSeconds)}</p>
                      <p className="text-[10px] text-[#8d7482]">{formatRelativeDate(ev.timestamp)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
