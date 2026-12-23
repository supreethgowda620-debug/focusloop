import { loadActiveDataset } from "@/lib/data";
import { buildCategoryDistribution, buildWeeklySeries } from "@/lib/analytics/engine";
import { PageHeader } from "@/components/ui/primitives";
import { ScreenTimeClient } from "@/components/screentime/ScreenTimeClient";
import { LiveDeviceSyncPanel } from "@/components/screentime/LiveDeviceSyncPanel";

export default async function ScreenTimePage() {
  const { data, configured } = await loadActiveDataset();

  const weeklySeries = buildWeeklySeries(
    data.sessions,
    data.screenTime,
    data.distractions,
    data.recoveryOutcomes
  );
  const categoryDist = buildCategoryDistribution(data.screenTime);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Digital Usage Monitor"
        title="Screen Time Tracker"
        description="Stream live Windows active-window usage automatically or log daily device usage across app categories."
      />
      <LiveDeviceSyncPanel supabaseConfigured={configured} />
      <ScreenTimeClient
        records={data.screenTime}
        weeklySeries={weeklySeries}
        categoryDistribution={categoryDist}
        dailyLimitMinutes={data.profile?.daily_screen_limit_minutes ?? 240}
      />
    </div>
  );
}
