import Link from "next/link";
import {
  Clock,
  Flame,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  Timer,
  LifeBuoy,
  Sparkles,
  CheckCircle2,
  Smartphone,
} from "lucide-react";
import { loadActiveDataset } from "@/lib/data";
import {
  buildCategoryDistribution,
  buildPersonalizedInsights,
  buildWeeklySeries,
  computeCoreStats,
} from "@/lib/analytics/engine";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Progress } from "@/components/ui/primitives";
import { CategoryPieChart, FocusTrendChart } from "@/components/charts/FocusCharts";
import { LiveDeviceSyncPanel } from "@/components/screentime/LiveDeviceSyncPanel";
import { formatMinutes, formatRelativeDate } from "@/lib/utils";

export default async function DashboardPage() {
  const { data, configured } = await loadActiveDataset();

  const stats = computeCoreStats(
    data.sessions,
    data.screenTime,
    data.distractions,
    data.recoveryOutcomes
  );
  const weeklySeries = buildWeeklySeries(
    data.sessions,
    data.screenTime,
    data.distractions,
    data.recoveryOutcomes
  );
  const distByCategory = buildCategoryDistribution(data.distractions);
  const insights = buildPersonalizedInsights(
    stats,
    data.distractions,
    data.screenTime,
    data.sessions
  );

  const studyGoal = data.profile?.study_goal_minutes ?? 120;
  const goalPct = Math.min(100, Math.round((stats.todayFocusMinutes / Math.max(1, studyGoal)) * 100));

  // Unified recent activity stream
  const activities = [
    ...data.sessions.slice(0, 6).map((s) => ({
      id: `s-${s.id}`,
      type: "session" as const,
      title: `${s.subject}${s.task_label ? ` — ${s.task_label}` : ""}`,
      meta: `${s.actual_minutes}m • ${s.status}`,
      time: s.started_at,
      badge: s.status === "completed" ? ("emerald" as const) : ("amber" as const),
    })),
    ...data.distractions.slice(0, 6).map((d) => ({
      id: `d-${d.id}`,
      type: "distraction" as const,
      title: d.reason,
      meta: `${d.category} • ${d.duration_minutes}m lost`,
      time: d.occurred_at,
      badge: "magenta" as const,
    })),
    ...data.recoveryOutcomes.slice(0, 4).map((r) => ({
      id: `r-${r.id}`,
      type: "recovery" as const,
      title: `Recovered via ${r.recommended_action}`,
      meta: r.resumed_focus ? "Resumed focus successfully" : "Reset completed",
      time: r.created_at,
      badge: "cyan" as const,
    })),
  ]
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 7);

  const firstName =
    data.profile?.full_name?.split(" ")[0] ||
    "Student";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Command Overview"
        title={`Welcome back, ${firstName}`}
        description="Your live snapshot of focused study time, recurring distraction leaks, streak momentum, and recovery effectiveness."
        actions={
          <>
            <Link href="/timer">
              <Button>
                <Timer className="h-4 w-4" />
                Start Focus Sprint
              </Button>
            </Link>
            <Link href="/rescue">
              <Button variant="magenta">
                <LifeBuoy className="h-4 w-4" />
                Got Distracted?
              </Button>
            </Link>
          </>
        }
      />

      <LiveDeviceSyncPanel supabaseConfigured={configured} compact />

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="glass-panel-hover relative overflow-hidden">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-xs text-[#a58d9a] font-medium">Today&apos;s Focus Time</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-white mt-1">
                {formatMinutes(stats.todayFocusMinutes)}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-cyan-300">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <Progress value={goalPct} color="cyan" className="mb-2" />
          <p className="text-[11px] text-[#9e8894]">
            {goalPct}% of daily {formatMinutes(studyGoal)} goal • {stats.todaySessionsCount} session(s)
          </p>
        </Card>

        <Card className="glass-panel-hover">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-xs text-[#a58d9a] font-medium">Daily Distractions</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-white mt-1">
                {stats.todayDistractionsCount}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-pink-500/15 border border-pink-400/25 flex items-center justify-center text-pink-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <p className="text-[11px] text-[#9e8894]">
            {formatMinutes(stats.todayDistractionMinutes)} interrupted today •{" "}
            <span className="text-pink-200">{stats.weeklyDistractions} this week</span>
          </p>
        </Card>

        <Card className="glass-panel-hover">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-xs text-[#a58d9a] font-medium">Focus Streak</p>
              <p className="text-3xl font-bold font-mono tabular-nums text-white mt-1">
                {stats.currentStreak}
                <span className="text-sm font-sans font-normal text-[#a58d9a] ml-1.5">days</span>
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300">
              <Flame className="h-5 w-5" />
            </div>
          </div>
          <p className="text-[11px] text-[#9e8894]">
            Personal best: <span className="text-amber-200 font-medium">{stats.longestStreak} day(s)</span> • Rewarding consistency
          </p>
        </Card>

        <Card className="glass-panel-hover">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-xs text-[#a58d9a] font-medium">Habit Score</p>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="text-3xl font-bold font-mono tabular-nums text-white">
                  {stats.habitScore}
                </p>
                <Badge variant={stats.habitScore >= 70 ? "emerald" : stats.habitScore > 0 ? "cyan" : "default"}>
                  Grade {stats.habitGrade}
                </Badge>
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <p className="text-[11px] text-[#9e8894]">
            {stats.weeklyCompletionRate}% weekly completion • {stats.recoverySuccessRate}% rescue rate
          </p>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Weekly Focus vs Distraction Trend</CardTitle>
              <CardDescription>
                {formatMinutes(stats.weeklyFocusMinutes)} focused this week ({stats.focusDeltaPct >= 0 ? "+" : ""}
                {stats.focusDeltaPct}% vs last week)
              </CardDescription>
            </div>
            <Link href="/analytics" className="text-xs text-cyan-300 hover:underline inline-flex items-center gap-1">
              Deep dive <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.sessions.length > 0 || data.distractions.length > 0 ? (
              <FocusTrendChart data={weeklySeries} />
            ) : (
              <EmptyState
                icon={<TrendingUp className="h-5 w-5" />}
                title="No weekly records yet"
                description="Complete a Focus Timer session or log a distraction to bring this live chart to life."
                action={
                  <Link href="/timer">
                    <Button size="sm">Start First Session</Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Distraction Mix</CardTitle>
              <CardDescription>Share of interrupted minutes</CardDescription>
            </div>
            <Link href="/distraction-dna" className="text-xs text-pink-300 hover:underline">
              DNA
            </Link>
          </CardHeader>
          <CardContent>
            {distByCategory.length > 0 ? (
              <CategoryPieChart data={distByCategory} />
            ) : (
              <EmptyState
                icon={<AlertTriangle className="h-5 w-5" />}
                title="Zero distractions logged"
                description="Capture the category and reason whenever your focus slips."
                action={
                  <Link href="/distractions">
                    <Button variant="secondary" size="sm">Open Journal</Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recommendations + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-300" />
              <CardTitle>Personalized Recommendations</CardTitle>
            </div>
            <CardDescription>Generated dynamically from your real database records</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {insights.map((ins, i) => (
              <div
                key={i}
                className="rounded-xl border border-white/[0.08] bg-black/25 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{ins.title}</p>
                  <Badge variant={ins.tone}>{ins.tone === "magenta" ? "Priority" : "Action"}</Badge>
                </div>
                <p className="text-xs text-[#b098a5] leading-relaxed">{ins.detail}</p>
                <Link
                  href={ins.actionHref}
                  className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
                >
                  {ins.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>
                Live feed of sessions, interruptions, and completed recoveries
              </CardDescription>
            </div>
            <Badge variant="default">
              <Smartphone className="h-3 w-3" />
              {formatMinutes(stats.todayScreenMinutes)} screen today
            </Badge>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="Your timeline is ready"
                description="Every focus sprint, distraction entry, screen-time log, and recovery action appears here automatically."
              />
            ) : (
              <div className="divide-y divide-white/[0.07]">
                {activities.map((a) => (
                  <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{a.title}</p>
                      <p className="text-xs text-[#9e8894] mt-0.5">{a.meta}</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <Badge variant={a.badge}>{a.type}</Badge>
                      <span className="text-[11px] font-mono text-[#8d7482]">
                        {formatRelativeDate(a.time)}
                      </span>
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
