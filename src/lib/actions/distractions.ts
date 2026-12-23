"use server";

import { revalidatePath } from "next/cache";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { LOCAL_USER_ID, newLocalId, readLocalDb, writeLocalDb } from "@/lib/local-db";
import { distractionSchema } from "@/lib/schemas";
import { syncUserQuestProgress } from "./quest";
import type { ActionResult, DistractionCategory, DistractionRecord, TriggerSource } from "@/lib/types";

export async function createDistractionAction(input: {
  category: string;
  reason: string;
  triggerSource: string;
  durationMinutes: number;
  severity: number;
  occurredAt?: string;
  sessionId?: string | null;
  notes?: string | null;
}): Promise<ActionResult<DistractionRecord>> {
  const parsed = distractionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid distraction log." };
  }

  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    const row: DistractionRecord = {
      id: newLocalId(),
      user_id: LOCAL_USER_ID,
      session_id: parsed.data.sessionId || null,
      category: parsed.data.category as DistractionCategory,
      reason: parsed.data.reason,
      trigger_source: parsed.data.triggerSource as TriggerSource,
      duration_minutes: parsed.data.durationMinutes,
      severity: parsed.data.severity,
      occurred_at: parsed.data.occurredAt || new Date().toISOString(),
      notes: parsed.data.notes || null,
      is_demo: false,
      created_at: new Date().toISOString(),
    };
    db.distractions.unshift(row);
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "Distraction logged locally.", data: row };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { data, error } = await supabase
    .from("distraction_records")
    .insert({
      user_id: user.id,
      session_id: parsed.data.sessionId || null,
      category: parsed.data.category,
      reason: parsed.data.reason,
      trigger_source: parsed.data.triggerSource,
      duration_minutes: parsed.data.durationMinutes,
      severity: parsed.data.severity,
      occurred_at: parsed.data.occurredAt || new Date().toISOString(),
      notes: parsed.data.notes || null,
      is_demo: false,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };

  await syncUserQuestProgress(user.id);
  revalidatePath("/", "layout");
  return { success: true, message: "Distraction logged to your journal.", data };
}

export async function deleteDistractionAction(id: string): Promise<ActionResult> {
  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    db.distractions = db.distractions.filter((r) => r.id !== id);
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "Distraction removed." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { error } = await supabase
    .from("distraction_records")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  await syncUserQuestProgress(user.id);
  revalidatePath("/", "layout");
  return { success: true, message: "Distraction removed." };
}
