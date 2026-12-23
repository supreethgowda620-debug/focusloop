import { loadActiveDataset } from "@/lib/data";
import { PageHeader } from "@/components/ui/primitives";
import { FocusTimerClient } from "@/components/timer/FocusTimerClient";

export default async function TimerPage() {
  const { data } = await loadActiveDataset();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Deep Work Monitor"
        title="Focus Timer"
        description="Run customizable focus sprints and breaks, record interruptions the moment they happen, and auto-save every session."
      />

      <FocusTimerClient
        initialSessions={data.sessions}
        defaultFocusMinutes={data.profile?.preferred_focus_minutes ?? 25}
        defaultBreakMinutes={data.profile?.preferred_break_minutes ?? 5}
        soundDefault={data.profile?.sound_enabled ?? true}
      />
    </div>
  );
}
