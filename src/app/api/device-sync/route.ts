import { NextResponse } from "next/server";
import { z } from "zod";
import { readLiveSnapshot, recordLiveSample, writeLiveSnapshot } from "@/lib/device-sync";
import { LOCAL_USER_ID, newLocalId, readLocalDb, writeLocalDb } from "@/lib/local-db";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { syncUserQuestProgress } from "@/lib/actions/quest";
import { getDateKey } from "@/lib/utils";

const sampleSchema = z.object({
  processName: z.string().trim().min(1).max(120),
  windowTitle: z.string().max(300).default(""),
  durationSeconds: z.coerce.number().min(1).max(300).default(3),
  isIdle: z.boolean().optional().default(false),
  timestamp: z.string().optional(),
});

function isAuthorizedCollector(request: Request): boolean {
  const configuredToken = process.env.FOCUSLOOP_SYNC_TOKEN;
  if (configuredToken) {
    return request.headers.get("x-focusloop-token") === configuredToken;
  }
  const host = request.headers.get("host") ?? "";
  return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
}

export async function GET() {
  const snapshot = await readLiveSnapshot();
  const heartbeatMs = snapshot.lastHeartbeatAt ? new Date(snapshot.lastHeartbeatAt).getTime() : 0;
  const isConnected = heartbeatMs > 0 && Date.now() - heartbeatMs < 20000;

  const appsList = Object.values(snapshot.apps).sort((a, b) => b.totalSeconds - a.totalSeconds);
  const totalSecondsToday = appsList.reduce((acc, a) => acc + a.totalSeconds, 0);
  const productiveSeconds = appsList
    .filter((a) => a.category === "Academic" || a.category === "Productivity")
    .reduce((acc, a) => acc + a.totalSeconds, 0);

  return NextResponse.json({
    connected: isConnected,
    dateKey: snapshot.dateKey,
    lastHeartbeatAt: snapshot.lastHeartbeatAt,
    activeApp: snapshot.activeApp,
    activeProcess: snapshot.activeProcess,
    activeWindowTitle: snapshot.activeWindowTitle,
    activeCategory: snapshot.activeCategory,
    isIdle: snapshot.isIdle,
    totalSecondsToday,
    productiveSeconds,
    apps: appsList,
    recentEvents: snapshot.recentEvents.slice(0, 15),
  });
}

export async function POST(request: Request) {
  if (!isAuthorizedCollector(request)) {
    return NextResponse.json({ error: "Unauthorized collector request." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = sampleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid telemetry payload." },
      { status: 400 }
    );
  }

  const snapshot = await recordLiveSample(parsed.data);
  return NextResponse.json({
    ok: true,
    activeApp: snapshot.activeApp,
    activeCategory: snapshot.activeCategory,
    totalAppsToday: Object.keys(snapshot.apps).length,
  });
}

/**
 * Syncs today's real Windows active-window totals into Supabase `screen_time_records`
 * for the currently signed-in user (no mock data).
 */
export async function PUT() {
  const snapshot = await readLiveSnapshot();
  const todayKey = getDateKey(new Date());
  const apps = Object.values(snapshot.apps).filter((a) => a.totalSeconds >= 60);

  if (apps.length === 0) {
    return NextResponse.json(
      { error: "At least 1 minute of live usage is needed before syncing." },
      { status: 400 }
    );
  }

  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    db.screenTime = db.screenTime.filter(
      (r) => !(r.record_date === todayKey && r.notes === "Synced live from Windows collector")
    );
    const rows = apps.map((a) => ({
      id: newLocalId(),
      user_id: LOCAL_USER_ID,
      record_date: todayKey,
      app_name: a.appName,
      category: a.category,
      duration_minutes: Math.max(1, Math.round(a.totalSeconds / 60)),
      notes: "Synced live from Windows collector",
      is_demo: false,
      created_at: new Date().toISOString(),
    }));
    db.screenTime.unshift(...rows);
    await writeLocalDb(db);
    return NextResponse.json({
      ok: true,
      syncedCount: rows.length,
      message: `Synced ${rows.length} live app(s) into your local Screen Time log.`,
    });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in first to save live totals to your database." }, { status: 401 });
  }

  // Replace previous auto-synced rows for today so repeated syncs stay accurate and deduplicated
  await supabase
    .from("screen_time_records")
    .delete()
    .eq("user_id", user.id)
    .eq("record_date", todayKey)
    .eq("notes", "Synced live from Windows collector");

  const rows = apps.map((a) => ({
    user_id: user.id,
    record_date: todayKey,
    app_name: a.appName,
    category: a.category,
    duration_minutes: Math.max(1, Math.round(a.totalSeconds / 60)),
    notes: "Synced live from Windows collector",
    is_demo: false,
  }));

  const { error } = await supabase.from("screen_time_records").insert(rows);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await syncUserQuestProgress(user.id);
  return NextResponse.json({
    ok: true,
    syncedCount: rows.length,
    message: `Synced ${rows.length} live app(s) into your PostgreSQL Screen Time log.`,
  });
}

export async function DELETE(request: Request) {
  if (!isAuthorizedCollector(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await writeLiveSnapshot({
    dateKey: getDateKey(new Date()),
    lastHeartbeatAt: null,
    activeApp: null,
    activeProcess: null,
    activeWindowTitle: null,
    activeCategory: null,
    isIdle: false,
    apps: {},
    recentEvents: [],
  });
  return NextResponse.json({ ok: true });
}
