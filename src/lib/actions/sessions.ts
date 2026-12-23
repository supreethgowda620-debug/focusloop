"use server";

import { revalidatePath } from "next/cache";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { LOCAL_USER_ID, newLocalId, readLocalDb, writeLocalDb } from "@/lib/local-db";
import { focusSessionSchema } from "@/lib/schemas";
import { syncUserQuestProgress } from "./quest";
import type { ActionResult, FocusSession } from "@/lib/types";

export async function createFocusSessionAction(input: {
  subject: string;
  taskLabel?: string | null;
  mode: "focus" | "break" | "long_break";
  plannedMinutes: number;
  actualMinutes: number;
  status: "completed" | "interrupted" | "cancelled";
  interruptionsCount?: number;
  startedAt?: string;
  endedAt?: string;
  notes?: string | null;
}): Promise<ActionResult<FocusSession>> {
  const parsed = focusSessionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid session data." };
  }

  const now = new Date();
  const endedAt = parsed.data.endedAt ?? now.toISOString();
  const startedAt =
    parsed.data.startedAt ??
    new Date(now.getTime() - parsed.data.actualMinutes * 60000).toISOString();

  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    const row: FocusSession = {
      id: newLocalId(),
      user_id: LOCAL_USER_ID,
      subject: parsed.data.subject,
      task_label: parsed.data.taskLabel || null,
      mode: parsed.data.mode,
      planned_minutes: parsed.data.plannedMinutes,
      actual_minutes: parsed.data.actualMinutes,
      status: parsed.data.status,
      interruptions_count: parsed.data.interruptionsCount,
      started_at: startedAt,
      ended_at: endedAt,
      notes: parsed.data.notes || null,
      is_demo: false,
      created_at: now.toISOString(),
    };
    db.sessions.unshift(row);
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "Focus session saved locally.", data: row };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { data, error } = await supabase
    .from("focus_sessions")
    .insert({
      user_id: user.id,
      subject: parsed.data.subject,
      task_label: parsed.data.taskLabel || null,
      mode: parsed.data.mode,
      planned_minutes: parsed.data.plannedMinutes,
      actual_minutes: parsed.data.actualMinutes,
      status: parsed.data.status,
      interruptions_count: parsed.data.interruptionsCount,
      started_at: startedAt,
      ended_at: endedAt,
      notes: parsed.data.notes || null,
      is_demo: false,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };

  await syncUserQuestProgress(user.id);
  revalidatePath("/", "layout");
  return { success: true, message: "Focus session saved.", data };
}

export async function deleteFocusSessionAction(id: string): Promise<ActionResult> {
  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    db.sessions = db.sessions.filter((s) => s.id !== id);
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "Session deleted." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { error } = await supabase
    .from("focus_sessions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  await syncUserQuestProgress(user.id);
  revalidatePath("/", "layout");
  return { success: true, message: "Session deleted." };
}
