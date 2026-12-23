import { FileText, Download } from "lucide-react";
import { loadActiveDataset } from "@/lib/data";
import {
  buildCategoryDistribution,
  buildWeeklySeries,
  computeCoreStats,
} from "@/lib/analytics/engine";
import { generateDistractionDNA } from "@/lib/analytics/dna";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/primitives";
import { WeeklyProgressBarChart, CategoryPieChart } from "@/components/charts/FocusCharts";
import { PrintButton } from "@/components/reports/PrintButton";
import { formatMinutes, getStartOfWeek } from "@/lib/utils";

export default async function WeeklyReportsPage() {
  const { data } = await loadActiveDataset();

  const sessions = data.sessions;
  const screenTime = data.screenTime;
  const distractions = data.distractions;
  const recoveries = data.recoveryOutcomes;

  const stats = computeCoreStats(sessions, screenTime, distractions, recoveries);
  const weekly = buildWeeklySeries(sessions, screenTime, distractions, recoveries);
  const distPie = buildCategoryDistribution(distractions);
  const dna = generateDistractionDNA(sessions, distractions, recoveries);

  const weekStart = getStartOfWeek(new Date());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const dateRange = `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Weekly Consistency Audit"
        title="Weekly Reports"
        description={`Summary for ${dateRange} — printable for review or academic mini-project demonstrations.`}
        actions={
          <>
            <a href="/api/export?type=sessions" className="no-print">
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4" />
                Export Sessions CSV
              </Button>
            </a>
            <PrintButton />
          </>
        }
      />

      {/* Executive Summary */}
      <Card className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <FileText className="h-4 w-4 text-cyan-300" />
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                FocusLoop Weekly Audit
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white">
              {data?.profile?.full_name ?? "Student"} — {dateRange}
            </h2>
            <p className="text-xs text-[#a58d9a] mt-1">
              Focus Archetype: <span className="text-white font-medium">{dna.archetype.name}</span> ({dna.signatureCode})
            </p>
          </div>
          <div className="text-left md:text-right">
            <p className="text-[11px] uppercase tracking-wider text-[#9e8894]">Habit Health Grade</p>
            <p className="text-5xl font-bold font-mono gradient-text">{stats.habitGrade}</p>
            <p className="text-xs text-[#a58d9a]">Score: {stats.habitScore}/100</p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
          <div>
            <p className="text-xs text-[#9e8894]">Weekly Focus Time</p>
            <p className="text-xl font-bold font-mono text-white mt-0.5">
              {formatMinutes(stats.weeklyFocusMinutes)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9e8894]">Completed Sprints</p>
            <p className="text-xl font-bold font-mono text-cyan-300 mt-0.5">
              {stats.weeklySessionsCompleted} / {stats.weeklySessionsTotal}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9e8894]">Distractions Logged</p>
            <p className="text-xl font-bold font-mono text-pink-300 mt-0.5">
              {stats.weeklyDistractions}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9e8894]">Screen Time Logged</p>
            <p className="text-xl font-bold font-mono text-amber-200 mt-0.5">
              {formatMinutes(stats.weeklyScreenMinutes)}
            </p>
          </div>
        </div>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Monday – Sunday Progress</CardTitle>
            <CardDescription>Focus minutes compared against distracted minutes</CardDescription>
          </CardHeader>
          <CardContent>
            <WeeklyProgressBarChart data={weekly} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Distraction Sources</CardTitle>
            <CardDescription>Category breakdown driving recovery strategy</CardDescription>
          </CardHeader>
          <CardContent>
            {distPie.length > 0 ? (
              <CategoryPieChart data={distPie} />
            ) : (
              <p className="text-xs text-[#9e8894] py-12 text-center">No distractions recorded this week.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recovery Protocol Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Next Week&apos;s Recovery Protocol</CardTitle>
          <CardDescription>Generated automatically from this week&apos;s recorded patterns</CardDescription>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-white/[0.08] bg-black/25 p-4 space-y-1.5">
            <Badge variant="magenta">Top Leak</Badge>
            <p className="text-sm font-semibold text-white">
              {dna.topCategory ? `${dna.topCategory.name} (${dna.topCategory.percentage}%)` : "Keep tracking"}
            </p>
            <p className="text-xs text-[#a58d9a]">
              Add one digital friction rule (mute alerts, grayscale, or closed tabs) before your study sprints.
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-black/25 p-4 space-y-1.5">
            <Badge variant="cyan">Consistency Target</Badge>
            <p className="text-sm font-semibold text-white">
              {stats.currentStreak > 0 ? `Protect your ${stats.currentStreak}-day streak` : "Build a 3-day anchor"}
            </p>
            <p className="text-xs text-[#a58d9a]">
              Aim for one short 15-minute sprint on low-energy days rather than chasing marathon hours.
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-black/25 p-4 space-y-1.5">
            <Badge variant="emerald">Recovery Loop</Badge>
            <p className="text-sm font-semibold text-white">
              {stats.recoverySuccessRate}% bounce-back rate
            </p>
            <p className="text-xs text-[#a58d9a]">
              Use Instant Focus Rescue immediately after any interruption to keep recovery under 2 minutes.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
