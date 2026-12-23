"use server";

import { revalidatePath } from "next/cache";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { readLocalDb, writeLocalDb } from "@/lib/local-db";
import { profileSchema } from "@/lib/schemas";
import { syncUserQuestProgress } from "./quest";
import type { ActionResult } from "@/lib/types";

export async function updateProfileAction(input: {
  fullName: string;
  academicFocus?: string | null;
  studyGoalMinutes: number;
  dailyScreenLimitMinutes: number;
  preferredFocusMinutes: number;
  preferredBreakMinutes: number;
  timezone: string;
  soundEnabled: boolean;
}): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid profile settings." };
  }

  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    db.profile = {
      ...db.profile,
      full_name: parsed.data.fullName,
      academic_focus: parsed.data.academicFocus || null,
      study_goal_minutes: parsed.data.studyGoalMinutes,
      daily_screen_limit_minutes: parsed.data.dailyScreenLimitMinutes,
      preferred_focus_minutes: parsed.data.preferredFocusMinutes,
      preferred_break_minutes: parsed.data.preferredBreakMinutes,
      timezone: parsed.data.timezone,
      sound_enabled: parsed.data.soundEnabled,
      updated_at: new Date().toISOString(),
    };
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "Profile settings saved locally." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { error } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      email: user.email,
      full_name: parsed.data.fullName,
      academic_focus: parsed.data.academicFocus || null,
      study_goal_minutes: parsed.data.studyGoalMinutes,
      daily_screen_limit_minutes: parsed.data.dailyScreenLimitMinutes,
      preferred_focus_minutes: parsed.data.preferredFocusMinutes,
      preferred_break_minutes: parsed.data.preferredBreakMinutes,
      timezone: parsed.data.timezone,
      sound_enabled: parsed.data.soundEnabled,
    },
    { onConflict: "id" }
  );

  if (error) return { success: false, error: error.message };

  revalidatePath("/", "layout");
  return { success: true, message: "Profile settings saved." };
}

export async function clearDemoDataAction(): Promise<ActionResult> {
  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    db.recoveryOutcomes = db.recoveryOutcomes.filter((r) => !r.is_demo);
    db.distractions = db.distractions.filter((r) => !r.is_demo);
    db.screenTime = db.screenTime.filter((r) => !r.is_demo);
    db.sessions = db.sessions.filter((r) => !r.is_demo);
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "All optional demo records cleared." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  await Promise.all([
    supabase.from("recovery_outcomes").delete().eq("user_id", user.id).eq("is_demo", true),
    supabase.from("distraction_records").delete().eq("user_id", user.id).eq("is_demo", true),
    supabase.from("screen_time_records").delete().eq("user_id", user.id).eq("is_demo", true),
    supabase.from("focus_sessions").delete().eq("user_id", user.id).eq("is_demo", true),
  ]);

  await syncUserQuestProgress(user.id);
  revalidatePath("/", "layout");
  return { success: true, message: "All optional demo records cleared." };
}

export async function regenerateSyncTokenAction(): Promise<ActionResult<{ token: string }>> {
  if (!isSupabaseServerConfigured()) {
    return {
      success: false,
      error: "Connect Supabase to generate a personal cloud device sync key.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { data, error } = await supabase.rpc("regenerate_sync_token");
  if (error) {
    return {
      success: false,
      error: "Run supabase/schema_sync_keys.sql in Supabase SQL Editor first.",
    };
  }

  revalidatePath("/settings");
  return {
    success: true,
    message: "New device sync key generated.",
    data: { token: String(data) },
  };
}
