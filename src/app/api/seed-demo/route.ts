import { NextResponse } from "next/server";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  CATALOG_RECOVERY_ACTIVITIES,
  LOCAL_USER_ID,
  newLocalId,
  readLocalDb,
  writeLocalDb,
} from "@/lib/local-db";
import { syncUserQuestProgress } from "@/lib/actions/quest";
import type { DistractionCategory, ScreenTimeCategory, SessionStatus, TriggerSource } from "@/lib/types";
import { getDateKey } from "@/lib/utils";

function buildDemoRecords(now: Date) {
  const daysAgo = (days: number, hour: number, minute = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  const sessionSeeds = [
    { days: 6, hour: 9, subject: "Data Structures", task: "Graph traversal (BFS/DFS)", planned: 25, actual: 25, status: "completed" as SessionStatus, intr: 0, note: "Clear morning sprint" },
    { days: 5, hour: 10, subject: "Operating Systems", task: "CPU scheduling numericals", planned: 45, actual: 45, status: "completed" as SessionStatus, intr: 1, note: "Brief notification check" },
    { days: 4, hour: 19, subject: "DBMS", task: "Normalization & BCNF", planned: 25, actual: 16, status: "interrupted" as SessionStatus, intr: 2, note: "Group chat pulled focus" },
    { days: 4, hour: 9, subject: "Computer Networks", task: "TCP congestion control", planned: 25, actual: 25, status: "completed" as SessionStatus, intr: 0, note: "High focus before lectures" },
    { days: 3, hour: 10, subject: "Algorithms", task: "Dynamic programming practice", planned: 45, actual: 45, status: "completed" as SessionStatus, intr: 0, note: "Phone in another room" },
    { days: 2, hour: 14, subject: "Software Engineering", task: "UML & architecture notes", planned: 25, actual: 25, status: "completed" as SessionStatus, intr: 1, note: "Recovered after quick stretch" },
    { days: 2, hour: 21, subject: "DBMS", task: "SQL indexing lab prep", planned: 25, actual: 14, status: "interrupted" as SessionStatus, intr: 2, note: "Tired late night drift" },
    { days: 1, hour: 9, subject: "Algorithms", task: "Greedy proof revision", planned: 45, actual: 45, status: "completed" as SessionStatus, intr: 0, note: "Personal best clarity" },
    { days: 1, hour: 16, subject: "Operating Systems", task: "Deadlock avoidance", planned: 25, actual: 25, status: "completed" as SessionStatus, intr: 0, note: "Steady afternoon cycle" },
    { days: 0, hour: Math.max(8, now.getHours() - 2), subject: "Project Architecture", task: "Reviewing FocusLoop schema", planned: 25, actual: 25, status: "completed" as SessionStatus, intr: 0, note: "Clean focused session" },
  ];

  const screenTimeSeeds = [
    { days: 4, app: "Instagram", cat: "Social Media" as ScreenTimeCategory, mins: 68, note: "Evening reels scrolling" },
    { days: 4, app: "VS Code", cat: "Academic" as ScreenTimeCategory, mins: 130, note: "Algorithms lab" },
    { days: 3, app: "YouTube", cat: "Entertainment" as ScreenTimeCategory, mins: 85, note: "Watched tech videos past break" },
    { days: 3, app: "WhatsApp", cat: "Messaging" as ScreenTimeCategory, mins: 42, note: "Study group coordination" },
    { days: 2, app: "Notion", cat: "Productivity" as ScreenTimeCategory, mins: 95, note: "Semester revision sheet" },
    { days: 2, app: "Instagram", cat: "Social Media" as ScreenTimeCategory, mins: 54, note: "Mid-afternoon break drift" },
    { days: 1, app: "Discord", cat: "Messaging" as ScreenTimeCategory, mins: 34, note: "Project sync" },
    { days: 1, app: "Netflix", cat: "Entertainment" as ScreenTimeCategory, mins: 65, note: "Late evening wind-down" },
    { days: 0, app: "VS Code", cat: "Academic" as ScreenTimeCategory, mins: 115, note: "Coding sprint" },
    { days: 0, app: "Instagram", cat: "Social Media" as ScreenTimeCategory, mins: 26, note: "Short check-in" },
  ];

  const distractionSeeds = [
    { days: 5, hour: 19, cat: "Social Media" as DistractionCategory, reason: "Opened Instagram reels out of boredom", trigger: "Habit/Boredom" as TriggerSource, mins: 15, sev: 4, note: "Happened after heavy reading" },
    { days: 4, hour: 19, cat: "Messaging" as DistractionCategory, reason: "WhatsApp group notification buzzed", trigger: "Notification" as TriggerSource, mins: 12, sev: 3, note: "Broke DBMS study block" },
    { days: 3, hour: 21, cat: "Entertainment" as DistractionCategory, reason: "YouTube autoplay recommendations", trigger: "Curiosity" as TriggerSource, mins: 24, sev: 4, note: "Left tab open next to notes" },
    { days: 2, hour: 15, cat: "Social Media" as DistractionCategory, reason: "Checked feed between hard DP problems", trigger: "Stress/Overwhelm" as TriggerSource, mins: 14, sev: 3, note: "Avoidance trigger" },
    { days: 2, hour: 21, cat: "Entertainment" as DistractionCategory, reason: "Too tired to focus, started streaming clips", trigger: "Fatigue" as TriggerSource, mins: 20, sev: 4, note: "Should wrap deep study by 20:30" },
    { days: 1, hour: 18, cat: "Messaging" as DistractionCategory, reason: "Discord ping from lab partner", trigger: "Peer/Message" as TriggerSource, mins: 9, sev: 2, note: "Quick reply pulled attention" },
    { days: 0, hour: Math.max(9, now.getHours() - 1), cat: "Social Media" as DistractionCategory, reason: "Reflexively unlocked phone during pause", trigger: "Habit/Boredom" as TriggerSource, mins: 6, sev: 2, note: "Caught it quickly" },
  ];

  const recoverySeeds = [
    { days: 4, reason: "WhatsApp group notification", action: "Parking Lot Capture", status: "completed" as const, resumed: true, rating: 4, secs: 90 },
    { days: 3, reason: "Late evening YouTube drift", action: "Box Breathing Reset", status: "completed" as const, resumed: true, rating: 5, secs: 120 },
    { days: 2, reason: "Stuck on DP problem", action: "2-Minute Micro-Task Split", status: "completed" as const, resumed: true, rating: 5, secs: 110 },
    { days: 1, reason: "Fatigue scrolling", action: "20-20-20 Eyes & Stretch", status: "completed" as const, resumed: false, rating: 3, secs: 140 },
    { days: 0, reason: "Habitual phone check", action: "Digital Friction Sweep", status: "completed" as const, resumed: true, rating: 5, secs: 75 },
  ];

  return { daysAgo, sessionSeeds, screenTimeSeeds, distractionSeeds, recoverySeeds };
}

export async function POST() {
  const now = new Date();
  const { daysAgo, sessionSeeds, screenTimeSeeds, distractionSeeds, recoverySeeds } = buildDemoRecords(now);

  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    db.sessions = db.sessions.filter((r) => !r.is_demo);
    db.screenTime = db.screenTime.filter((r) => !r.is_demo);
    db.distractions = db.distractions.filter((r) => !r.is_demo);
    db.recoveryOutcomes = db.recoveryOutcomes.filter((r) => !r.is_demo);

    const sessions = sessionSeeds.map((s) => {
      const start = daysAgo(s.days, s.hour, 0);
      const end = new Date(start.getTime() + s.actual * 60000);
      return {
        id: newLocalId(),
        user_id: LOCAL_USER_ID,
        subject: s.subject,
        task_label: s.task,
        mode: "focus" as const,
        planned_minutes: s.planned,
        actual_minutes: s.actual,
        status: s.status,
        interruptions_count: s.intr,
        started_at: start.toISOString(),
        ended_at: end.toISOString(),
        notes: s.note,
        is_demo: true,
        created_at: start.toISOString(),
      };
    });

    const screenTime = screenTimeSeeds.map((r) => ({
      id: newLocalId(),
      user_id: LOCAL_USER_ID,
      record_date: getDateKey(daysAgo(r.days, 12)),
      app_name: r.app,
      category: r.cat,
      duration_minutes: r.mins,
      notes: r.note,
      is_demo: true,
      created_at: now.toISOString(),
    }));

    const distractions = distractionSeeds.map((d) => ({
      id: newLocalId(),
      user_id: LOCAL_USER_ID,
      session_id: sessions[0]?.id ?? null,
      category: d.cat,
      reason: d.reason,
      trigger_source: d.trigger,
      duration_minutes: d.mins,
      severity: d.sev,
      occurred_at: daysAgo(d.days, d.hour, 15).toISOString(),
      notes: d.note,
      is_demo: true,
      created_at: now.toISOString(),
    }));

    const recoveries = recoverySeeds.map((r, i) => ({
      id: newLocalId(),
      user_id: LOCAL_USER_ID,
      distraction_id: distractions[i]?.id ?? null,
      activity_id: CATALOG_RECOVERY_ACTIVITIES[i % CATALOG_RECOVERY_ACTIVITIES.length].id,
      session_id: null,
      reason_summary: r.reason,
      recommended_action: r.action,
      status: r.status,
      resumed_focus: r.resumed,
      effectiveness_rating: r.rating,
      recovery_seconds: r.secs,
      notes: null,
      is_demo: true,
      created_at: daysAgo(r.days, 18, 30).toISOString(),
    }));

    db.sessions.push(...sessions);
    db.screenTime.push(...screenTime);
    db.distractions.push(...distractions);
    db.recoveryOutcomes.push(...recoveries);

    await writeLocalDb(db);
    return NextResponse.json({
      success: true,
      message: "Optional 7-day demo dataset loaded locally. Clear it anytime in Settings.",
    });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await Promise.all([
    supabase.from("recovery_outcomes").delete().eq("user_id", user.id).eq("is_demo", true),
    supabase.from("distraction_records").delete().eq("user_id", user.id).eq("is_demo", true),
    supabase.from("screen_time_records").delete().eq("user_id", user.id).eq("is_demo", true),
    supabase.from("focus_sessions").delete().eq("user_id", user.id).eq("is_demo", true),
  ]);

  const insertedSessions = await supabase
    .from("focus_sessions")
    .insert(
      sessionSeeds.map((s) => {
        const start = daysAgo(s.days, s.hour, 0);
        const end = new Date(start.getTime() + s.actual * 60000);
        return {
          user_id: user.id,
          subject: s.subject,
          task_label: s.task,
          mode: "focus",
          planned_minutes: s.planned,
          actual_minutes: s.actual,
          status: s.status,
          interruptions_count: s.intr,
          started_at: start.toISOString(),
          ended_at: end.toISOString(),
          notes: s.note,
          is_demo: true,
        };
      })
    )
    .select("id");

  await supabase.from("screen_time_records").insert(
    screenTimeSeeds.map((r) => ({
      user_id: user.id,
      record_date: getDateKey(daysAgo(r.days, 12)),
      app_name: r.app,
      category: r.cat,
      duration_minutes: r.mins,
      notes: r.note,
      is_demo: true,
    }))
  );

  const insertedDistractions = await supabase
    .from("distraction_records")
    .insert(
      distractionSeeds.map((d) => ({
        user_id: user.id,
        session_id: insertedSessions.data?.[0]?.id ?? null,
        category: d.cat,
        reason: d.reason,
        trigger_source: d.trigger,
        duration_minutes: d.mins,
        severity: d.sev,
        occurred_at: daysAgo(d.days, d.hour, 15).toISOString(),
        notes: d.note,
        is_demo: true,
      }))
    )
    .select("id");

  const { data: activities } = await supabase.from("recovery_activities").select("id, title").limit(3);

  await supabase.from("recovery_outcomes").insert(
    recoverySeeds.map((r, i) => ({
      user_id: user.id,
      distraction_id: insertedDistractions.data?.[i]?.id ?? null,
      activity_id: activities?.[i % Math.max(1, activities.length)]?.id ?? null,
      reason_summary: r.reason,
      recommended_action: r.action,
      status: r.status,
      resumed_focus: r.resumed,
      effectiveness_rating: r.rating,
      recovery_seconds: r.secs,
      created_at: daysAgo(r.days, 18, 30).toISOString(),
      is_demo: true,
    }))
  );

  await syncUserQuestProgress(user.id);

  return NextResponse.json({
    success: true,
    message: "Optional demo dataset loaded. All demo records are flagged and can be cleared anytime in Settings.",
  });
}
