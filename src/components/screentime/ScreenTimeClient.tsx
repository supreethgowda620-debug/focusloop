"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  Smartphone,
  Laptop,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Download,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { toast } from "sonner";
import { createScreenTimeAction, deleteScreenTimeAction } from "@/lib/actions/screentime";
import {
  CATEGORY_COLORS,
  COMMON_APPS_SUGGESTIONS,
  SCREEN_TIME_CATEGORIES,
} from "@/lib/constants";
import type { ScreenTimeRecord } from "@/lib/types";
import type { DailySeriesPoint, DistributionSlice } from "@/lib/analytics/engine";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/primitives";
import { formatMinutes, getDateKey } from "@/lib/utils";

const tooltipStyle = {
  backgroundColor: "rgba(22, 10, 18, 0.96)",
  border: "1px solid rgba(255, 220, 235, 0.14)",
  borderRadius: "12px",
  color: "#f8f2f5",
  fontSize: "12px",
  boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
};

const APP_RING_PALETTE = [
  "#22d3ee",
  "#ec4899",
  "#a855f7",
  "#f59e0b",
  "#10b981",
  "#38bdf8",
  "#f43f5e",
  "#94a3b8",
];

function formatDayHeading(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) {
    const d = new Date(`${dateKey}T12:00:00`);
    return `Today, ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  }
  const d = new Date(`${dateKey}T12:00:00`);
  const yest = new Date(`${todayKey}T12:00:00`);
  yest.setDate(yest.getDate() - 1);
  if (dateKey === getDateKey(yest)) {
    return `Yesterday, ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  }
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = new Date(`${dateKey}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return getDateKey(d);
}

export function ScreenTimeClient({
  records,
  dailyLimitMinutes,
}: {
  records: ScreenTimeRecord[];
  weeklySeries: DailySeriesPoint[];
  categoryDistribution: DistributionSlice[];
  dailyLimitMinutes: number;
}) {
  const router = useRouter();
  const todayKey = useMemo(() => getDateKey(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [deviceView, setDeviceView] = useState<"phone" | "laptop" | "all">("laptop");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [showManualForm, setShowManualForm] = useState(false);
  const [showAllApps, setShowAllApps] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Auto-select the user's current device on mount (Phone shows Phone, Laptop shows Laptop!)
  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const isMobile = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
    setDeviceView(isMobile ? "phone" : "laptop");
  }, []);

  // Manual entry form state (optional, collapsed by default)
  const [recordDate, setRecordDate] = useState(todayKey);
  const [appName, setAppName] = useState("");
  const [category, setCategory] = useState("Social Media");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Filter all records to the active device view (strict separation between Laptop & Phone)
  const deviceRecords = useMemo(() => {
    if (deviceView === "all") return records;
    if (deviceView === "laptop") {
      return records.filter((r) => r.source === "windows_collector");
    }
    // phone: Android Digital Wellbeing or mobile webhook entries
    return records.filter(
      (r) => r.source === "android_wellbeing" || r.source === "webhook"
    );
  }, [records, deviceView]);

  // Records for selected date within the active device
  const dayRecords = useMemo(
    () => deviceRecords.filter((r) => r.record_date === selectedDate),
    [deviceRecords, selectedDate]
  );

  // Aggregate per-app usage for selected date (Digital Wellbeing ring & list)
  const dayApps = useMemo(() => {
    const map = new Map<
      string,
      {
        appName: string;
        category: string;
        minutes: number;
        entries: number;
        source: string | null;
      }
    >();

    for (const r of dayRecords) {
      const key = r.app_name.trim().toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.minutes += r.duration_minutes;
        prev.entries += 1;
        if (!prev.source && r.source) prev.source = r.source;
      } else {
        map.set(key, {
          appName: r.app_name,
          category: r.category,
          minutes: r.duration_minutes,
          entries: 1,
          source: r.source ?? null,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.minutes - a.minutes);
  }, [dayRecords]);

  const dayTotalMinutes = useMemo(
    () => dayApps.reduce((acc, a) => acc + a.minutes, 0),
    [dayApps]
  );

  const dayProductiveMinutes = useMemo(
    () =>
      dayApps
        .filter((a) => a.category === "Academic" || a.category === "Productivity")
        .reduce((acc, a) => acc + a.minutes, 0),
    [dayApps]
  );

  const dayDistractingMinutes = Math.max(0, dayTotalMinutes - dayProductiveMinutes);
  const distractionPct =
    dayTotalMinutes > 0 ? Math.round((dayDistractingMinutes / dayTotalMinutes) * 100) : 0;

  // Ring slices: top 6 apps + grouped "Other" slice for clean Digital Wellbeing ring
  const ringData = useMemo(() => {
    if (dayApps.length === 0) return [];
    const top = dayApps.slice(0, 6).map((a, i) => ({
      name: a.appName,
      value: a.minutes,
      category: a.category,
      color: CATEGORY_COLORS[a.category] ?? APP_RING_PALETTE[i % APP_RING_PALETTE.length],
    }));
    const rest = dayApps.slice(6).reduce((acc, a) => acc + a.minutes, 0);
    if (rest > 0) {
      top.push({ name: "Other apps", value: rest, category: "Others", color: "#64748b" });
    }
    return top;
  }, [dayApps]);

  // 7-day strip ending on today (clickable bars!)
  const sevenDayBars = useMemo(() => {
    const days: Array<{
      dateKey: string;
      day: string;
      minutes: number;
      isSelected: boolean;
    }> = [];
    for (let i = 6; i >= 0; i--) {
      const dk = shiftDateKey(todayKey, -i);
      const mins = deviceRecords
        .filter((r) => r.record_date === dk)
        .reduce((acc, r) => acc + r.duration_minutes, 0);
      const d = new Date(`${dk}T12:00:00`);
      days.push({
        dateKey: dk,
        day: d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3),
        minutes: mins,
        isSelected: dk === selectedDate,
      });
    }
    return days;
  }, [deviceRecords, todayKey, selectedDate]);

  const filteredApps = useMemo(() => {
    if (categoryFilter === "ALL") return dayApps;
    return dayApps.filter((a) => a.category === categoryFilter);
  }, [dayApps, categoryFilter]);

  const visibleApps = showAllApps ? filteredApps : filteredApps.slice(0, 8);
  const availableCategories = useMemo(
    () => Array.from(new Set(dayApps.map((a) => a.category))),
    [dayApps]
  );

  // Latest date that has data for THIS device
  const latestDataDate = useMemo(() => {
    if (deviceRecords.length === 0) return null;
    return deviceRecords.reduce(
      (max, r) => (r.record_date > max ? r.record_date : max),
      deviceRecords[0].record_date
    );
  }, [deviceRecords]);

  const limitPct = Math.min(100, Math.round((dayTotalMinutes / Math.max(1, dailyLimitMinutes)) * 100));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await createScreenTimeAction({
      recordDate,
      appName,
      category,
      durationMinutes: Number(durationMinutes),
      notes: notes || null,
    });
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error ?? "Failed to log screen time.");
      return;
    }
    toast.success(`Logged ${durationMinutes}m for ${appName}.`);
    setAppName("");
    setNotes("");
    setSelectedDate(recordDate);
    setShowManualForm(false);
    router.refresh();
  }

  async function handleDelete(id: string) {
    const res = await deleteScreenTimeAction(id);
    if (!res.success) toast.error(res.error ?? "Delete failed.");
    else {
      toast.success("Entry removed.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar (Device Switcher + Digital Wellbeing date switcher + optional manual trigger) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Device Switcher (defaults to the exact device you're on!) */}
          <div className="inline-flex items-center gap-1 rounded-2xl bg-black/30 border border-white/[0.1] p-1">
            {(
              [
                { id: "phone", label: "Phone", Icon: Smartphone },
                { id: "laptop", label: "Laptop", Icon: Laptop },
                { id: "all", label: "All", Icon: Layers },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setDeviceView(id);
                  setCategoryFilter("ALL");
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  deviceView === id
                    ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/35"
                    : "text-[#9e8894] hover:text-white border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 rounded-2xl bg-black/30 border border-white/[0.1] px-1.5 py-1">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
            className="p-1.5 rounded-xl text-[#cbb9c3] hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-3 text-sm font-semibold text-white min-w-[148px] text-center">
            {formatDayHeading(selectedDate, todayKey)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
            disabled={selectedDate >= todayKey}
            className="p-1.5 rounded-xl text-[#cbb9c3] hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a href="/api/export?type=screentime">
            <Button variant="secondary" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </a>
          <Button
            variant={showManualForm ? "outline" : "secondary"}
            size="sm"
            onClick={() => setShowManualForm((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" />
            Optional Manual Entry
          </Button>
        </div>
      </div>

      {/* Collapsible Manual Entry Form (Hidden by default for clean Digital Wellbeing view) */}
      {showManualForm && (
        <Card className="border-cyan-400/25">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Add Manual Screen-Time Entry</CardTitle>
            <CardDescription>
              Optional override when you want to log an offline or unsynced app manually.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <Label htmlFor="st-date">Date</Label>
                <Input
                  id="st-date"
                  type="date"
                  value={recordDate}
                  onChange={(e) => setRecordDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="st-app">App / Website</Label>
                <Input
                  id="st-app"
                  placeholder="e.g., Instagram"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="st-cat">Category</Label>
                <Select id="st-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {SCREEN_TIME_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="st-mins">Minutes</Label>
                <Input
                  id="st-mins"
                  type="number"
                  min={1}
                  max={1440}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  required
                />
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Save Entry
              </Button>
              <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-1.5 pt-1">
                {COMMON_APPS_SUGGESTIONS.slice(0, 8).map((s) => (
                  <button
                    key={s.app}
                    type="button"
                    onClick={() => {
                      setAppName(s.app);
                      setCategory(s.category);
                    }}
                    className="text-[10.5px] px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[#cbb9c3] hover:border-cyan-400/35 hover:text-cyan-200 cursor-pointer"
                  >
                    {s.app}
                  </button>
                ))}
                <Textarea
                  placeholder="Optional note..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-2 min-h-[42px] h-[42px]"
                />
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* ICONIC DIGITAL WELLBEING HERO RING + 7-DAY BAR CHART */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Radial Donut Ring Card */}
        <Card className="xl:col-span-6 relative overflow-hidden">
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-56 w-56 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />

          <div className="relative flex flex-col items-center">
            <div className="relative w-full max-w-[320px] h-[290px]">
              {ringData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={ringData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={92}
                      outerRadius={122}
                      paddingAngle={2.5}
                      cornerRadius={8}
                      stroke="rgba(15,10,14,0.85)"
                      strokeWidth={2}
                    >
                      {ringData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: number | string) => [formatMinutes(Number(val)), "Used"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <svg viewBox="0 0 260 260" className="w-full h-full">
                  <circle
                    cx="130"
                    cy="130"
                    r="102"
                    fill="none"
                    stroke="rgba(255,220,235,0.09)"
                    strokeWidth="26"
                  />
                </svg>
              )}

              {/* Center Digital Wellbeing Readout */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a58d9a]">
                  {selectedDate === todayKey ? "Today" : formatDayHeading(selectedDate, todayKey).split(",")[0]}
                </p>
                <p className="text-4xl font-bold font-mono tabular-nums text-white tracking-tight mt-1">
                  {formatMinutes(dayTotalMinutes)}
                </p>
                <p className="text-[11px] text-[#9e8894] mt-1">
                  {limitPct}% of {formatMinutes(dailyLimitMinutes)} limit
                </p>
              </div>
            </div>

            {/* Ring Legend Pills */}
            {ringData.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 mt-1 mb-4">
                {ringData.map((slice) => (
                  <span
                    key={slice.name}
                    className="inline-flex items-center gap-1.5 text-[11px] text-[#dfd3d9] bg-black/25 border border-white/[0.08] px-2.5 py-1 rounded-full"
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate max-w-[110px]">{slice.name}</span>
                    <span className="font-mono text-[#9e8894]">{formatMinutes(slice.value)}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Digital Wellbeing Signature 3-Metric Strip */}
            <div className="w-full grid grid-cols-3 gap-2 pt-4 mt-2 border-t border-white/[0.08] text-center">
              <div className="space-y-0.5">
                <p className="text-[11px] text-[#9e8894] flex items-center justify-center gap-1">
                  <Clock className="h-3 w-3 text-cyan-300" /> Productive
                </p>
                <p className="text-lg font-bold font-mono text-cyan-300">
                  {formatMinutes(dayProductiveMinutes)}
                </p>
              </div>
              <div className="space-y-0.5 border-x border-white/[0.08]">
                <p className="text-[11px] text-[#9e8894] flex items-center justify-center gap-1">
                  <Layers className="h-3 w-3 text-white/70" /> Apps Used
                </p>
                <p className="text-lg font-bold font-mono text-white">
                  {dayApps.length}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[11px] text-[#9e8894] flex items-center justify-center gap-1">
                  <ShieldAlert className="h-3 w-3 text-pink-300" /> Distracting
                </p>
                <p className="text-lg font-bold font-mono text-pink-300">
                  {distractionPct}%
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Weekly 7-Day Activity Strip (clickable day bars!) */}
        <Card className="xl:col-span-6 flex flex-col justify-between">
          <CardHeader>
            <CardTitle>7-Day Screen Time</CardTitle>
            <CardDescription>
              Tap any day bar to inspect that day&apos;s Digital Wellbeing ring &amp; app breakdown
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sevenDayBars}
                  margin={{ top: 14, right: 10, left: -16, bottom: 0 }}
                  onClick={(state) => {
                    const clickedKey = state?.activePayload?.[0]?.payload?.dateKey as string | undefined;
                    if (clickedKey) setSelectedDate(clickedKey);
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,220,235,0.07)" vertical={false} />
                  <XAxis dataKey="day" stroke="#9e8894" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#9e8894"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${Math.round(Number(v) / 60)}h`}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: number | string) => [formatMinutes(Number(val)), "Total Screen Time"]}
                  />
                  <ReferenceLine
                    y={dailyLimitMinutes}
                    stroke="#ec4899"
                    strokeDasharray="4 4"
                    label={{
                      value: `Limit ${formatMinutes(dailyLimitMinutes)}`,
                      position: "insideTopRight",
                      fill: "#f9a8d4",
                      fontSize: 10,
                    }}
                  />
                  <Bar dataKey="minutes" radius={[8, 8, 2, 2]} maxBarSize={38} className="cursor-pointer">
                    {sevenDayBars.map((entry) => (
                      <Cell
                        key={entry.dateKey}
                        fill={entry.isSelected ? "#22d3ee" : "rgba(34,211,238,0.28)"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-white/[0.08]">
              <div className="rounded-xl bg-black/25 border border-white/[0.07] p-3">
                <p className="text-[10.5px] text-[#9e8894]">7-Day Total</p>
                <p className="text-lg font-bold font-mono text-white mt-0.5">
                  {formatMinutes(sevenDayBars.reduce((a, b) => a + b.minutes, 0))}
                </p>
              </div>
              <div className="rounded-xl bg-black/25 border border-white/[0.07] p-3">
                <p className="text-[10.5px] text-[#9e8894]">Daily Average</p>
                <p className="text-lg font-bold font-mono text-cyan-200 mt-0.5">
                  {formatMinutes(Math.round(sevenDayBars.reduce((a, b) => a + b.minutes, 0) / 7))}
                </p>
              </div>
              <div className="rounded-xl bg-black/25 border border-white/[0.07] p-3 col-span-2 sm:col-span-1">
                <p className="text-[10.5px] text-[#9e8894]">Top App ({formatDayHeading(selectedDate, todayKey).split(",")[0]})</p>
                <p className="text-sm font-bold text-pink-200 mt-1 truncate">
                  {dayApps[0] ? `${dayApps[0].appName} (${formatMinutes(dayApps[0].minutes)})` : "—"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* RANKED PER-APP ACTIVITY LIST (Google Digital Wellbeing style) */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0">
          <div>
            <CardTitle>App Activity — {formatDayHeading(selectedDate, todayKey)}</CardTitle>
            <CardDescription>
              Ranked from most-used to least-used app with exact duration and category breakdown
            </CardDescription>
          </div>
          {availableCategories.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter("ALL")}
                className={`text-[11px] px-2.5 py-1 rounded-full border cursor-pointer ${
                  categoryFilter === "ALL"
                    ? "bg-cyan-500/20 border-cyan-400/35 text-cyan-200"
                    : "bg-black/25 border-white/[0.08] text-[#a58d9a] hover:text-white"
                }`}
              >
                All ({dayApps.length})
              </button>
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border cursor-pointer ${
                    categoryFilter === cat
                      ? "bg-pink-500/20 border-pink-400/35 text-pink-200"
                      : "bg-black/25 border-white/[0.08] text-[#a58d9a] hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </CardHeader>

        <CardContent>
          {filteredApps.length === 0 ? (
            <EmptyState
              icon={deviceView === "laptop" ? <Laptop className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
              title={
                deviceView === "phone"
                  ? "No phone screen time tracked yet"
                  : deviceView === "laptop"
                    ? `No laptop activity for ${formatDayHeading(selectedDate, todayKey)}`
                    : `No app activity synced for ${formatDayHeading(selectedDate, todayKey)}`
              }
              description={
                deviceView === "phone"
                  ? "Phone data stays separate from your laptop. To auto-track real Android Digital Wellbeing usage on this phone, install the FocusLoop Android Companion App (or MacroDroid webhook)."
                  : latestDataDate && latestDataDate !== selectedDate
                    ? `Latest laptop data is on ${formatDayHeading(latestDataDate, todayKey)}. Jump to that date or keep the Windows collector running.`
                    : "Run the Windows PC Auto-Sync command from Settings to track your laptop's real active apps automatically."
              }
              action={
                latestDataDate && latestDataDate !== selectedDate ? (
                  <Button size="sm" variant="secondary" onClick={() => setSelectedDate(latestDataDate)}>
                    Jump to {formatDayHeading(latestDataDate, todayKey)}
                  </Button>
                ) : deviceView === "phone" && records.some((r) => r.source === "windows_collector") ? (
                  <Button size="sm" variant="secondary" onClick={() => setDeviceView("laptop")}>
                    View Laptop Data
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {visibleApps.map((app) => {
                const maxMins = Math.max(1, filteredApps[0]?.minutes ?? 1);
                const relWidth = Math.max(3, Math.round((app.minutes / maxMins) * 100));
                const sharePct =
                  dayTotalMinutes > 0 ? Math.round((app.minutes / dayTotalMinutes) * 100) : 0;
                const barColor = CATEGORY_COLORS[app.category] ?? "#22d3ee";

                return (
                  <div
                    key={app.appName}
                    className="rounded-2xl bg-black/25 border border-white/[0.07] hover:border-white/[0.15] transition-colors p-4"
                  >
                    <div className="flex items-center justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-10 w-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 border border-white/15 shadow-inner"
                          style={{ backgroundColor: `${barColor}35` }}
                        >
                          {app.appName.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-[15px] font-semibold text-white truncate">
                              {app.appName}
                            </p>
                            {app.source === "android_wellbeing" && (
                              <Badge variant="emerald">Digital Wellbeing</Badge>
                            )}
                            {app.source === "windows_collector" && (
                              <Badge variant="cyan">Windows Live</Badge>
                            )}
                            {app.source === "webhook" && (
                              <Badge variant="purple">Auto-Sync</Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-[#9e8894]">{app.category}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-lg font-bold font-mono text-white tabular-nums">
                          {formatMinutes(app.minutes)}
                        </p>
                        <p className="text-[10.5px] font-mono text-[#9e8894]">
                          {sharePct}% of day
                        </p>
                      </div>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${relWidth}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}

              {filteredApps.length > 8 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => setShowAllApps((v) => !v)}
                >
                  {showAllApps ? (
                    <>
                      <ChevronUp className="h-4 w-4" /> Show Fewer Apps
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4" /> Show All {filteredApps.length} Apps
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Collapsible Raw Log Table (keeps Digital Wellbeing UI uncluttered!) */}
      {deviceRecords.length > 0 && (
        <Card>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div>
              <h3 className="text-sm font-semibold text-white">Raw Sync History ({deviceRecords.length})</h3>
              <p className="text-xs text-[#9e8894] mt-0.5">
                Inspect or delete individual synced entries
              </p>
            </div>
            {showHistory ? (
              <ChevronUp className="h-4 w-4 text-[#a58d9a]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#a58d9a]" />
            )}
          </button>

          {showHistory && (
            <div className="overflow-x-auto mt-4 pt-4 border-t border-white/[0.08]">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#9e8894]">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">App</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Duration</th>
                    <th className="py-2 pr-4">Source</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {deviceRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#cbb9c3]">{r.record_date}</td>
                      <td className="py-2.5 pr-4 font-medium text-white">{r.app_name}</td>
                      <td className="py-2.5 pr-4">
                        <Badge variant={r.category === "Academic" || r.category === "Productivity" ? "cyan" : "magenta"}>
                          {r.category}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-white">{formatMinutes(r.duration_minutes)}</td>
                      <td className="py-2.5 pr-4 text-xs text-[#9e8894]">{r.source ?? "manual"}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="p-1.5 text-[#8d7482] hover:text-rose-300 rounded-lg hover:bg-rose-500/10 cursor-pointer"
                          aria-label="Delete record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
