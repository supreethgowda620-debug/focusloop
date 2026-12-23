import { loadActiveDataset } from "@/lib/data";
import { PageHeader } from "@/components/ui/primitives";
import { SettingsClient } from "@/components/settings/SettingsClient";
import { SyncTokenCard } from "@/components/settings/SyncTokenCard";

export default async function SettingsPage() {
  const { data, email } = await loadActiveDataset();

  const demoCount =
    data.sessions.filter((s) => s.is_demo).length +
    data.screenTime.filter((s) => s.is_demo).length +
    data.distractions.filter((s) => s.is_demo).length +
    data.recoveryOutcomes.filter((s) => s.is_demo).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace & Preferences"
        title="Settings"
        description="Manage your study targets, automatic Digital Wellbeing sync key, default timer durations, and personal CSV exports."
      />
      <SyncTokenCard initialToken={data.profile?.sync_token ?? null} />
      <SettingsClient
        profile={data.profile}
        email={email}
        demoRecordCount={demoCount}
      />
    </div>
  );
}
