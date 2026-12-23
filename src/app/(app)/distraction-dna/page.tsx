import Link from "next/link";
import { Fingerprint, Shield, AlertCircle, Clock, Tag, ArrowRight } from "lucide-react";
import { loadActiveDataset } from "@/lib/data";
import { generateDistractionDNA } from "@/lib/analytics/dna";
import { buildCategoryDistribution } from "@/lib/analytics/engine";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, Progress } from "@/components/ui/primitives";
import { CategoryPieChart, DNARadarChart } from "@/components/charts/FocusCharts";
import { formatMinutes } from "@/lib/utils";

export default async function DistractionDNAPage() {
  const { data } = await loadActiveDataset();

  const dna = generateDistractionDNA(
    data.sessions,
    data.distractions,
    data.recoveryOutcomes
  );
  const catDist = buildCategoryDistribution(data.distractions);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal Focus Fingerprint"
        title="Distraction DNA"
        description="Your unique behavioral signature built from real distraction categories, root triggers, circadian patterns, and recovery resilience."
        actions={
          <Link href="/distractions">
            <Button variant="secondary" size="sm">
              Log Distraction
            </Button>
          </Link>
        }
      />

      {/* Archetype Hero */}
      <Card className="relative overflow-hidden p-6 sm:p-7">
        <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-pink-500/18 blur-[90px] pointer-events-none" />
        <div className="absolute -left-24 -bottom-24 h-64 w-64 rounded-full bg-cyan-500/15 blur-[90px] pointer-events-none" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant={dna.archetype.accent}>
                <Fingerprint className="h-3.5 w-3.5" />
                Signature {dna.signatureCode}
              </Badge>
              <Badge variant={dna.hasEnoughData ? "emerald" : "amber"}>
                {dna.hasEnoughData ? "Profile Active" : "Needs More Samples"}
              </Badge>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-white">
              {dna.archetype.name}
            </h2>
            <p className="text-sm font-medium text-cyan-200">{dna.archetype.subtitle}</p>
            <p className="text-sm text-[#c4aeb9] max-w-2xl leading-relaxed">
              {dna.archetype.description}
            </p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl bg-black/25 border border-emerald-400/20 p-3">
                <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">Core Strength</p>
                <p className="text-xs text-[#e6dce1] mt-1">{dna.archetype.strength}</p>
              </div>
              <div className="rounded-xl bg-black/25 border border-pink-400/20 p-3">
                <p className="text-[11px] uppercase tracking-wider text-pink-300 font-semibold">Primary Watch-Out</p>
                <p className="text-xs text-[#e6dce1] mt-1">{dna.archetype.watchOut}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <div className="rounded-2xl bg-black/30 border border-white/[0.1] p-4 space-y-3">
              <div>
                <p className="text-[11px] text-[#9e8894]">Top Category Leak</p>
                <p className="text-base font-semibold text-white mt-0.5">
                  {dna.topCategory ? `${dna.topCategory.name} (${dna.topCategory.percentage}%)` : "Not detected yet"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#9e8894]">Dominant Trigger</p>
                <p className="text-base font-semibold text-cyan-200 mt-0.5">
                  {dna.topTrigger ? `${dna.topTrigger.name} (${dna.topTrigger.percentage}%)` : "Not detected yet"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#9e8894]">Peak Vulnerability Window</p>
                <p className="text-base font-semibold text-pink-200 mt-0.5">
                  {dna.peakPeriod ? dna.peakPeriod.label : "No peak yet"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Radar + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>6-Axis Focus Fingerprint</CardTitle>
            <CardDescription>Computed directly from sessions, triggers & recovery history</CardDescription>
          </CardHeader>
          <CardContent>
            {dna.hasEnoughData ? (
              <DNARadarChart data={dna.radarMetrics} />
            ) : (
              <EmptyState
                icon={<Shield className="h-5 w-5" />}
                title="Calibrating your DNA radar"
                description="Log at least 2 focus sessions or distraction entries to visualize your 6-axis fingerprint."
                action={
                  <Link href="/timer">
                    <Button size="sm">Start Focus Session</Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Category Footprint</CardTitle>
            <CardDescription>Minutes interrupted across distraction types</CardDescription>
          </CardHeader>
          <CardContent>
            {catDist.length > 0 ? (
              <CategoryPieChart data={catDist} />
            ) : (
              <EmptyState
                icon={<AlertCircle className="h-5 w-5" />}
                title="No categories captured"
                description="Distraction categories appear here once logged in your journal."
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Period Distribution + Recurring Reason Keywords */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-300" />
              <CardTitle>Time-of-Day Pattern</CardTitle>
            </div>
            <CardDescription>Distraction count vs focused minutes across daily windows</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {dna.periodBreakdown.map((p) => {
              const maxDist = Math.max(1, ...dna.periodBreakdown.map((x) => x.distractions));
              const pct = Math.round((p.distractions / maxDist) * 100);
              return (
                <div key={p.period} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">{p.period}</span>
                    <span className="font-mono text-[#a58d9a]">
                      {formatMinutes(p.focusMinutes)} focused • {p.distractions} interruption(s)
                    </span>
                  </div>
                  <Progress value={p.distractions > 0 ? pct : 0} color="magenta" />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-pink-300" />
              <CardTitle>Recurring Reason Signals</CardTitle>
            </div>
            <CardDescription>Frequent keywords extracted from your distraction descriptions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {dna.recurringKeywords.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {dna.recurringKeywords.map((kw) => (
                  <Badge key={kw.word} variant="cyan" className="px-3 py-1 text-xs">
                    {kw.word} <span className="font-mono opacity-75">×{kw.count}</span>
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#9e8894]">
                Describe your distractions in the journal to surface recurring root-cause words here.
              </p>
            )}

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between">
              <span className="text-xs text-[#a58d9a]">
                Average Severity: <strong className="text-white font-mono">{dna.avgSeverity}/5</strong>
              </span>
              <Link
                href="/forecast"
                className="text-xs font-medium text-cyan-300 hover:underline inline-flex items-center gap-1"
              >
                See Forecast <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
