import { BarChart3 } from "lucide-react";
import { loadActiveDataset } from "@/lib/data";
import {
  buildCategoryDistribution,
  buildHourlyProfile,
  buildLastNDaysSeries,
  computeCoreStats,
} from "@/lib/analytics/engine";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/primitives";
import {
  CategoryPieChart,
  FocusTrendChart,
  HourlyActivityChart,
  ScreenTimeStackedChart,
} from "@/components/charts/FocusCharts";
import { formatMinutes } from "@/lib/utils";

export default async function AnalyticsPage() {
  const { data } = await loadActiveDataset();

  const sessions = data.sessions;
  const screenTime = data.screenTime;
  const distractions = data.distractions;
  const recoveries = data.recoveryOutcomes;

  const stats = computeCoreStats(sessions, screenTime, distractions, recoveries);
  const series14 = buildLastNDaysSeries(14, sessions, screenTime, distractions);
  const distPie = buildCategoryDistribution(distractions);
  const screenPie = buildCategoryDistribution(screenTime);
  const hourly = buildHourlyProfile(sessions, distractions);

  const totalFocus = sessions
    .filter((s) => s.mode === "focus" && s.status !== "cancelled")
    .reduce((a, s) => a + s.actual_minutes, 0);
  const avgSession =
    sessions.length > 0 ? Math.round(totalFocus / Math.max(1, sessions.filter((s) => s.mode === "focus").length)) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quantitative Insights"
        title="Analytics"
        description="Inspect 14-day focus momentum, distraction distribution, productive hours, study consistency, and screen-time balance."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs text-[#a58d9a]">Total Focus Logged</p>
          <p className="text-2xl font-bold font-mono text-white mt-1">{formatMinutes(totalFocus)}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#a58d9a]">Avg. Sprint Length</p>
          <p className="text-2xl font-bold font-mono text-cyan-300 mt-1">{formatMinutes(avgSession)}</p>
        </Card>
        <Card>
          <p className="text-xs text-[#a58d9a]">Completion Rate</p>
          <p className="text-2xl font-bold font-mono text-emerald-300 mt-1">{stats.weeklyCompletionRate}%</p>
        </Card>
        <Card>
          <p className="text-xs text-[#a58d9a]">Recovery Rate</p>
          <p className="text-2xl font-bold font-mono text-pink-300 mt-1">{stats.recoverySuccessRate}%</p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>14-Day Focus vs Distraction Trend</CardTitle>
          <CardDescription>Daily comparison computed directly from your PostgreSQL logs</CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length > 0 || distractions.length > 0 ? (
            <FocusTrendChart data={series14} />
          ) : (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" />}
              title="No trend data yet"
              description="Record sessions or distractions to populate your 14-day trendline."
            />
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Productive Hours Profile</CardTitle>
            <CardDescription>Focus minutes vs distraction minutes by hour of day</CardDescription>
          </CardHeader>
          <CardContent>
            {sessions.length > 0 || distractions.length > 0 ? (
              <HourlyActivityChart data={hourly} />
            ) : (
              <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="No hourly data" description="Log study blocks to visualize your peak hours." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>14-Day Screen-Time Balance</CardTitle>
            <CardDescription>Productive/academic usage vs leisure apps</CardDescription>
          </CardHeader>
          <CardContent>
            {screenTime.length > 0 ? (
              <ScreenTimeStackedChart data={series14} />
            ) : (
              <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="No screen-time data" description="Add daily usage entries to track balance." />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Distraction Distribution</CardTitle>
            <CardDescription>Minutes interrupted per category</CardDescription>
          </CardHeader>
          <CardContent>
            {distPie.length > 0 ? (
              <CategoryPieChart data={distPie} />
            ) : (
              <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="No distractions logged" description="Everything is quiet so far." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Screen-Time Distribution</CardTitle>
            <CardDescription>Total minutes per category</CardDescription>
          </CardHeader>
          <CardContent>
            {screenPie.length > 0 ? (
              <CategoryPieChart data={screenPie} />
            ) : (
              <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="No screen time logged" description="Add screen-time logs to inspect category shares." />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
