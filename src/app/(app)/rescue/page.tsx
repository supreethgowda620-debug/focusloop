import { loadActiveDataset } from "@/lib/data";
import { PageHeader } from "@/components/ui/primitives";
import { FocusRescueClient } from "@/components/rescue/FocusRescueClient";

export default async function FocusRescuePage() {
  const { data } = await loadActiveDataset();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Adaptive Recovery System"
        title="Instant Focus Rescue"
        description="Log a distraction, receive a matched recovery activity, follow guided breathing or micro-task splitting, and track your real bounce-back rate."
      />
      <FocusRescueClient
        activities={data.recoveryActivities}
        recentOutcomes={data.recoveryOutcomes}
      />
    </div>
  );
}
