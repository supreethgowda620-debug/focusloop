"use server";

import { revalidatePath } from "next/cache";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { LOCAL_USER_ID, newLocalId, readLocalDb, writeLocalDb } from "@/lib/local-db";
import { screenTimeSchema } from "@/lib/schemas";
import { syncUserQuestProgress } from "./quest";
import type { ActionResult, ScreenTimeCategory, ScreenTimeRecord } from "@/lib/types";

export async function createScreenTimeAction(input: {
  recordDate: string;
  appName: string;
  category: string;
  durationMinutes: number;
  notes?: string | null;
}): Promise<ActionResult<ScreenTimeRecord>> {
  const parsed = screenTimeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid screen-time entry." };
  }

  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    const row: ScreenTimeRecord = {
      id: newLocalId(),
      user_id: LOCAL_USER_ID,
      record_date: parsed.data.recordDate,
      app_name: parsed.data.appName,
      category: parsed.data.category as ScreenTimeCategory,
      duration_minutes: parsed.data.durationMinutes,
      notes: parsed.data.notes || null,
      is_demo: false,
      created_at: new Date().toISOString(),
    };
    db.screenTime.unshift(row);
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "Screen-time record saved locally.", data: row };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { data, error } = await supabase
    .from("screen_time_records")
    .insert({
      user_id: user.id,
      record_date: parsed.data.recordDate,
      app_name: parsed.data.appName,
      category: parsed.data.category,
      duration_minutes: parsed.data.durationMinutes,
      notes: parsed.data.notes || null,
      is_demo: false,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };

  await syncUserQuestProgress(user.id);
  revalidatePath("/", "layout");
  return { success: true, message: "Screen-time record added.", data };
}

export async function deleteScreenTimeAction(id: string): Promise<ActionResult> {
  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    db.screenTime = db.screenTime.filter((r) => r.id !== id);
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "Entry removed." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { error } = await supabase
    .from("screen_time_records")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  await syncUserQuestProgress(user.id);
  revalidatePath("/", "layout");
  return { success: true, message: "Entry removed." };
}
