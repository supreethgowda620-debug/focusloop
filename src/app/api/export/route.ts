import { NextResponse } from "next/server";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { loadLocalDataset } from "@/lib/local-db";
import { csvEscape } from "@/lib/utils";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "sessions";

  let csv = "";
  const filename = `focusloop-${type}.csv`;

  if (!isSupabaseServerConfigured()) {
    const local = await loadLocalDataset();
    if (type === "distractions") {
      const header = "occurred_at,category,trigger_source,reason,duration_minutes,severity,notes";
      const rows = local.distractions.map((r) =>
        [r.occurred_at, r.category, r.trigger_source, r.reason, r.duration_minutes, r.severity, r.notes].map(csvEscape).join(",")
      );
      csv = [header, ...rows].join("\n");
    } else if (type === "screentime") {
      const header = "record_date,app_name,category,duration_minutes,notes";
      const rows = local.screenTime.map((r) =>
        [r.record_date, r.app_name, r.category, r.duration_minutes, r.notes].map(csvEscape).join(",")
      );
      csv = [header, ...rows].join("\n");
    } else {
      const header = "started_at,subject,task_label,mode,planned_minutes,actual_minutes,status,interruptions_count,notes";
      const rows = local.sessions.map((r) =>
        [r.started_at, r.subject, r.task_label, r.mode, r.planned_minutes, r.actual_minutes, r.status, r.interruptions_count, r.notes].map(csvEscape).join(",")
      );
      csv = [header, ...rows].join("\n");
    }
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (type === "distractions") {
    const { data } = await supabase
      .from("distraction_records")
      .select("occurred_at, category, trigger_source, reason, duration_minutes, severity, notes")
      .eq("user_id", user.id)
      .order("occurred_at", { ascending: false });
    const header = "occurred_at,category,trigger_source,reason,duration_minutes,severity,notes";
    const rows = (data ?? []).map((r) =>
      [r.occurred_at, r.category, r.trigger_source, r.reason, r.duration_minutes, r.severity, r.notes]
        .map(csvEscape)
        .join(",")
    );
    csv = [header, ...rows].join("\n");
  } else if (type === "screentime") {
    const { data } = await supabase
      .from("screen_time_records")
      .select("record_date, app_name, category, duration_minutes, notes")
      .eq("user_id", user.id)
      .order("record_date", { ascending: false });
    const header = "record_date,app_name,category,duration_minutes,notes";
    const rows = (data ?? []).map((r) =>
      [r.record_date, r.app_name, r.category, r.duration_minutes, r.notes].map(csvEscape).join(",")
    );
    csv = [header, ...rows].join("\n");
  } else {
    const { data } = await supabase
      .from("focus_sessions")
      .select("started_at, subject, task_label, mode, planned_minutes, actual_minutes, status, interruptions_count, notes")
      .eq("user_id", user.id)
      .order("started_at", { ascending: false });
    const header = "started_at,subject,task_label,mode,planned_minutes,actual_minutes,status,interruptions_count,notes";
    const rows = (data ?? []).map((r) =>
      [r.started_at, r.subject, r.task_label, r.mode, r.planned_minutes, r.actual_minutes, r.status, r.interruptions_count, r.notes]
        .map(csvEscape)
        .join(",")
    );
    csv = [header, ...rows].join("\n");
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
