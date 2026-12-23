import { loadActiveDataset } from "@/lib/data";
import { PageHeader } from "@/components/ui/primitives";
import { DistractionsClient } from "@/components/distractions/DistractionsClient";

export default async function DistractionsPage() {
  const { data } = await loadActiveDataset();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Root-Cause Awareness"
        title="Distraction Journal"
        description="Record every focus break with its category, underlying trigger, duration, and notes. Search and filter entries to uncover hidden habits."
      />
      <DistractionsClient records={data.distractions} />
    </div>
  );
}
