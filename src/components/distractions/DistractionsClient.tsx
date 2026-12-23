"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Trash2, NotebookPen, Loader2, Filter } from "lucide-react";
import { toast } from "sonner";
import { createDistractionAction, deleteDistractionAction } from "@/lib/actions/distractions";
import { DISTRACTION_CATEGORIES, TRIGGER_SOURCES } from "@/lib/constants";
import type { DistractionRecord } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/primitives";
import { formatRelativeDate } from "@/lib/utils";

export function DistractionsClient({ records }: { records: DistractionRecord[] }) {
  const router = useRouter();
  const [category, setCategory] = useState("Social Media");
  const [triggerSource, setTriggerSource] = useState("Notification");
  const [reason, setReason] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [severity, setSeverity] = useState(3);
  const [occurredAt, setOccurredAt] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterTrigger, setFilterTrigger] = useState("ALL");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (filterCategory !== "ALL" && r.category !== filterCategory) return false;
      if (filterTrigger !== "ALL" && r.trigger_source !== filterTrigger) return false;
      if (
        q &&
        !r.reason.toLowerCase().includes(q) &&
        !(r.notes ?? "").toLowerCase().includes(q) &&
        !r.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, searchQuery, filterCategory, filterTrigger]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await createDistractionAction({
      category,
      triggerSource,
      reason,
      durationMinutes: Number(durationMinutes),
      severity: Number(severity),
      occurredAt: new Date(occurredAt).toISOString(),
      notes: notes || null,
    });
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error ?? "Failed to log distraction.");
      return;
    }

    toast.success("Distraction logged to your journal.");
    setReason("");
    setNotes("");
    router.refresh();
  }

  async function handleDelete(id: string) {
    const res = await deleteDistractionAction(id);
    if (!res.success) toast.error(res.error ?? "Failed to delete.");
    else {
      toast.success("Entry removed.");
      router.refresh();
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Add Form */}
      <Card className="lg:col-span-4 h-fit">
        <CardHeader>
          <CardTitle>Log Distraction</CardTitle>
          <CardDescription>Capture the exact trigger, not just the app</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="dj-cat">Category</Label>
                <Select id="dj-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {DISTRACTION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="dj-trig">Trigger Source</Label>
                <Select id="dj-trig" value={triggerSource} onChange={(e) => setTriggerSource(e.target.value)}>
                  {TRIGGER_SOURCES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="dj-reason">What pulled your focus?</Label>
              <Input
                id="dj-reason"
                placeholder="e.g., Opened YouTube autoplay during study break"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="dj-dur">Duration (min)</Label>
                <Input
                  id="dj-dur"
                  type="number"
                  min={1}
                  max={480}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  required
                />
              </div>
              <div>
                <Label htmlFor="dj-sev">Impact (1–5)</Label>
                <Input
                  id="dj-sev"
                  type="number"
                  min={1}
                  max={5}
                  value={severity}
                  onChange={(e) => setSeverity(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="dj-time">Date & time</Label>
              <Input
                id="dj-time"
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="dj-notes">Reflection notes (optional)</Label>
              <Textarea
                id="dj-notes"
                placeholder="What mood or study obstacle preceded this interruption?"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <Button type="submit" variant="magenta" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Save Journal Entry
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Searchable Log */}
      <Card className="lg:col-span-8">
        <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Journal Explorer</CardTitle>
            <CardDescription>
              Showing {filtered.length} of {records.length} logged distraction(s)
            </CardDescription>
          </div>
          <a href="/api/export?type=distractions">
            <Button variant="secondary" size="sm">Export CSV</Button>
          </a>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-[#8d7482] absolute left-3 top-3" />
              <Input
                placeholder="Search reasons or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-[#8d7482] shrink-0 hidden sm:block" />
              <Select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                <option value="ALL">All Categories</option>
                {DISTRACTION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
            <Select value={filterTrigger} onChange={(e) => setFilterTrigger(e.target.value)}>
              <option value="ALL">All Triggers</option>
              {TRIGGER_SOURCES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<NotebookPen className="h-5 w-5" />}
              title={records.length === 0 ? "Your journal is empty" : "No matching entries"}
              description={
                records.length === 0
                  ? "Log your first distraction reason to unlock Distraction DNA and Focus Forecast insights."
                  : "Try clearing your search or category filter."
              }
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-white/[0.08] bg-black/25 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="magenta">{r.category}</Badge>
                      <Badge variant="cyan">{r.trigger_source}</Badge>
                      <Badge variant={r.severity >= 4 ? "danger" : r.severity === 3 ? "amber" : "default"}>
                        Severity {r.severity}/5
                      </Badge>
                      {(r.notes?.startsWith("[auto:") || r.reason.startsWith("Auto-detected:")) && (
                        <Badge variant="emerald">Auto-Detected</Badge>
                      )}
                      {r.is_demo && <Badge variant="amber">demo</Badge>}
                    </div>
                    <p className="text-sm font-semibold text-white">{r.reason}</p>
                    {r.notes && <p className="text-xs text-[#a58d9a] leading-relaxed">{r.notes}</p>}
                    <p className="text-[11px] font-mono text-[#8d7482]">
                      {r.duration_minutes}m interrupted • {new Date(r.occurred_at).toLocaleString()} ({formatRelativeDate(r.occurred_at)})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(r.id)}
                    className="p-2 text-[#8d7482] hover:text-rose-300 rounded-lg hover:bg-rose-500/10 self-start shrink-0 cursor-pointer"
                    aria-label="Delete distraction entry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
