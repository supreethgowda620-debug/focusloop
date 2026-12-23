import Link from "next/link";
import { Sparkles, Info, Sun, AlertTriangle, CalendarClock, ArrowRight } from "lucide-react";
import { loadActiveDataset } from "@/lib/data";
import { generateFocusForecast } from "@/lib/analytics/forecast";
import { buildHourlyProfile } from "@/lib/analytics/engine";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Progress } from "@/components/ui/primitives";
import { HourlyActivityChart } from "@/components/charts/FocusCharts";
import { formatMinutes } from "@/lib/utils";

export default async function FocusForecastPage() {
  const { data } = await loadActiveDataset();

  const sessions = data.sessions;
  const distractions = data.distractions;
  const forecast = generateFocusForecast(sessions, distractions);
  const hourly = buildHourlyProfile(sessions, distractions);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Rule-Based Predictive Analytics"
        title="Focus Forecast"
        description="Identifies likely productive windows and higher-risk distraction periods using transparent rules over your historical records."
        actions={
          <Badge variant={forecast.confidenceLabel === "Strong history" ? "emerald" : forecast.confidenceLabel === "Emerging pattern" ? "cyan" : "amber"} className="px-3 py-1">
            {forecast.confidenceLabel} ({forecast.sampleSize.sessions}s / {forecast.sampleSize.distractions}d)
          </Badge>
        }
      />

      {/* Transparency Notice */}
      <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.07] p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-cyan-300 shrink-0 mt-0.5" />
        <p className="text-xs text-cyan-100/90 leading-relaxed">{forecast.disclaimer}</p>
      </div>

      {/* Best & Risky Windows */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="border-emerald-400/25">
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
                Strongest Observed Focus Window
              </p>
              <CardTitle className="text-xl mt-1">
                {forecast.bestFocusWindow ? forecast.bestFocusWindow.windowLabel : "Not enough history yet"}
              </CardTitle>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
              <Sun className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[#bfa9b5] leading-relaxed">
              {forecast.bestFocusWindow
                ? forecast.bestFocusWindow.explanation
                : "Complete a couple of focus sessions across different hours so FocusLoop can surface your best study block."}
            </p>
            {forecast.bestFocusWindow && (
              <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs">
                <span className="text-emerald-200 font-medium">Readiness score: {forecast.bestFocusWindow.score}/100</span>
                <span className="text-[#9e8894]">Best for deep work</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-pink-400/25">
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-pink-300 font-semibold">
                Highest Observed Risk Window
              </p>
              <CardTitle className="text-xl mt-1">
                {forecast.highRiskWindow && forecast.highRiskWindow.distractionsRecorded > 0
                  ? forecast.highRiskWindow.windowLabel
                  : "No high-risk window detected"}
              </CardTitle>
            </div>
            <div className="h-10 w-10 rounded-xl bg-pink-500/15 border border-pink-400/25 flex items-center justify-center text-pink-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[#bfa9b5] leading-relaxed">
              {forecast.highRiskWindow && forecast.highRiskWindow.distractionsRecorded > 0
                ? forecast.highRiskWindow.explanation
                : "Keep logging distractions with accurate timestamps to reveal which time blocks are most vulnerable."}
            </p>
            {forecast.highRiskWindow && forecast.highRiskWindow.distractionsRecorded > 0 && (
              <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs">
                <span className="text-pink-200 font-medium">{forecast.highRiskWindow.distractionsRecorded} logged interruption(s)</span>
                <span className="text-[#9e8894]">Use DND & 15m sprints</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Hourly Activity Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Historical Focus vs Distraction by Hour</CardTitle>
          <CardDescription>Raw minute distribution powering the forecast rules below</CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length > 0 || distractions.length > 0 ? (
            <HourlyActivityChart data={hourly} />
          ) : (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="Awaiting your first data points"
              description="Forecast charts update automatically as soon as sessions or distractions are recorded."
              action={
                <Link href="/timer">
                  <Button size="sm">Open Focus Timer</Button>
                </Link>
              }
            />
          )}
        </CardContent>
      </Card>

      {/* Window Breakdown Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {forecast.windows.map((w) => {
          const badgeVariant =
            w.riskLevel === "low"
              ? "emerald"
              : w.riskLevel === "moderate"
                ? "amber"
                : w.riskLevel === "elevated"
                  ? "danger"
                  : "default";
          const label =
            w.riskLevel === "low"
              ? "Low Risk"
              : w.riskLevel === "moderate"
                ? "Moderate Risk"
                : w.riskLevel === "elevated"
                  ? "Elevated Risk"
                  : "No Data";
          return (
            <Card key={w.windowLabel} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">{w.windowLabel}</h3>
                <Badge variant={badgeVariant}>{label}</Badge>
              </div>
              {w.riskLevel !== "insufficient" && (
                <Progress
                  value={w.score}
                  color={w.riskLevel === "low" ? "emerald" : w.riskLevel === "moderate" ? "amber" : "magenta"}
                />
              )}
              <p className="text-xs text-[#a58d9a] leading-relaxed">{w.explanation}</p>
              <div className="text-[11px] font-mono text-[#cbb9c3] pt-2 border-t border-white/[0.07] flex justify-between">
                <span>Focus: {formatMinutes(w.focusMinutesRecorded)}</span>
                <span>Distractions: {w.distractionsRecorded}</span>
              </div>
              <p className="text-[11px] text-cyan-200/90">Suggested: {w.recommendedTask}</p>
            </Card>
          );
        })}
      </div>

      {/* Suggested Study Schedule */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-cyan-300" />
              <CardTitle>Recommended Study Schedule</CardTitle>
            </div>
            <CardDescription>Each block explains exactly why it was suggested</CardDescription>
          </div>
          <Link href="/timer">
            <Button size="sm">
              Start Planned Block <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {forecast.suggestedSchedule.map((slot, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-white/[0.08] bg-black/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-cyan-300">{slot.timeBlock}</span>
                  <Badge variant={slot.confidence === "Data-backed" ? "emerald" : slot.confidence === "Moderate sample" ? "cyan" : "default"}>
                    {slot.confidence}
                  </Badge>
                </div>
                <p className="text-sm font-semibold text-white">
                  {slot.activity} ({slot.durationMinutes}m)
                </p>
                <p className="text-xs text-[#a58d9a]">{slot.reason}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
