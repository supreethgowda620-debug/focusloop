import { NextResponse } from "next/server";
import { z } from "zod";
import { classifyAndroidPackage, classifyWindowsActivity } from "@/lib/device-sync";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { getDateKey } from "@/lib/utils";

const appItemSchema = z.object({
  appName: z.string().trim().min(1).max(80).optional(),
  packageName: z.string().trim().max(160).optional(),
  processName: z.string().trim().max(120).optional(),
  windowTitle: z.string().max(300).optional(),
  category: z
    .enum([
      "Social Media",
      "Messaging",
      "Entertainment",
      "Gaming",
      "Productivity",
      "Academic",
      "Others",
    ])
    .optional(),
  minutes: z.coerce.number().min(0.1).max(1440).optional(),
  seconds: z.coerce.number().min(1).max(86400).optional(),
  durationMinutes: z.coerce.number().min(0.1).max(1440).optional(),
  notes: z.string().max(240).optional(),
});

const batchSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  source: z
    .enum(["android_wellbeing", "windows_collector", "webhook"])
    .optional()
    .default("android_wellbeing"),
  apps: z.array(appItemSchema).min(1).max(120).optional(),
  // Also allow simple single-app webhook payload (MacroDroid / Tasker)
  appName: z.string().trim().min(1).max(80).optional(),
  packageName: z.string().trim().max(160).optional(),
  category: z.string().optional(),
  minutes: z.coerce.number().min(0.1).max(1440).optional(),
  seconds: z.coerce.number().min(1).max(86400).optional(),
});

function extractSyncToken(request: Request): string | null {
  const headerToken = request.headers.get("x-focusloop-sync-key");
  if (headerToken?.trim()) return headerToken.trim();
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}

export async function GET() {
  return NextResponse.json({
    service: "FocusLoop Automatic Digital Wellbeing Sync API",
    method: "POST",
    authHeader: "x-focusloop-sync-key: <your personal sync key from /settings>",
    supportedSources: ["android_wellbeing", "windows_collector", "webhook"],
    examplePayload: {
      date: getDateKey(new Date()),
      source: "android_wellbeing",
      apps: [
        { appName: "Instagram", packageName: "com.instagram.android", minutes: 34 },
        { appName: "YouTube", packageName: "com.google.android.youtube", minutes: 52 },
      ],
    },
  });
}

export async function POST(request: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase cloud database is not configured." },
      { status: 503 }
    );
  }

  const syncToken = extractSyncToken(request);
  if (!syncToken || syncToken.length < 24) {
    return NextResponse.json(
      { error: "Missing or invalid x-focusloop-sync-key header. Copy your key from FocusLoop Settings." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid sync payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const rawItems =
    data.apps && data.apps.length > 0
      ? data.apps
      : data.appName || data.packageName
        ? [
            {
              appName: data.appName,
              packageName: data.packageName,
              minutes: data.minutes,
              seconds: data.seconds,
            },
          ]
        : [];

  if (rawItems.length === 0) {
    return NextResponse.json(
      { error: "Provide an `apps` array or a single `appName` + `minutes` entry." },
      { status: 400 }
    );
  }

  const aggregated = new Map<
    string,
    { app_name: string; category: string; duration_minutes: number; notes: string }
  >();

  for (const item of rawItems) {
    const mins =
      item.minutes ??
      item.durationMinutes ??
      (item.seconds ? Math.max(1, Math.round(item.seconds / 60)) : 0);
    if (mins < 1) continue;

    const classified =
      data.source === "windows_collector"
        ? classifyWindowsActivity(
            item.processName ?? item.appName ?? "App",
            item.windowTitle ?? item.appName ?? ""
          )
        : classifyAndroidPackage(item.packageName ?? item.appName ?? "", item.appName);

    const appName = (item.appName || classified.appName).slice(0, 60);
    const category = item.category || classified.category;
    const key = appName.toLowerCase();

    const prev = aggregated.get(key);
    if (prev) {
      prev.duration_minutes = Math.min(1440, prev.duration_minutes + Math.round(mins));
    } else {
      aggregated.set(key, {
        app_name: appName,
        category,
        duration_minutes: Math.min(1440, Math.round(mins)),
        notes:
          item.notes ||
          (data.source === "android_wellbeing"
            ? "Auto-synced from Android Digital Wellbeing"
            : data.source === "windows_collector"
              ? "Auto-synced from Windows Collector"
              : "Auto-synced via webhook"),
      });
    }
  }

  const payloadApps = Array.from(aggregated.values());
  if (payloadApps.length === 0) {
    return NextResponse.json(
      { ok: true, synced_count: 0, message: "No apps had >= 1 minute of foreground usage." }
    );
  }

  const supabase = await createClient();
  const { data: rpcRes, error } = await supabase.rpc("ingest_wellbeing_sync", {
    p_sync_token: syncToken,
    p_record_date: data.date ?? getDateKey(new Date()),
    p_source: data.source,
    p_apps: payloadApps,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const result = rpcRes as { ok?: boolean; error?: string; synced_count?: number } | null;
  if (!result?.ok) {
    return NextResponse.json(
      { error: result?.error ?? "Sync token rejected." },
      { status: 401 }
    );
  }

  return NextResponse.json(result);
}
