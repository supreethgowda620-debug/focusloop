"use server";

import { revalidatePath } from "next/cache";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { LOCAL_USER_ID, newLocalId, readLocalDb, writeLocalDb } from "@/lib/local-db";
import { recoveryOutcomeSchema } from "@/lib/schemas";
import { syncUserQuestProgress } from "./quest";
import type { ActionResult, RecoveryOutcome } from "@/lib/types";

export async function logRecoveryOutcomeAction(input: {
  distractionId?: string | null;
  activityId?: string | null;
  sessionId?: string | null;
  reasonSummary: string;
  recommendedAction: string;
  status: "started" | "completed" | "skipped";
  resumedFocus: boolean;
  effectivenessRating?: number | null;
  recoverySeconds: number;
  notes?: string | null;
}): Promise<ActionResult<RecoveryOutcome>> {
  const parsed = recoveryOutcomeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid recovery record." };
  }

  if (!isSupabaseServerConfigured()) {
    const db = await readLocalDb();
    const row: RecoveryOutcome = {
      id: newLocalId(),
      user_id: LOCAL_USER_ID,
      distraction_id: parsed.data.distractionId || null,
      activity_id: parsed.data.activityId || null,
      session_id: parsed.data.sessionId || null,
      reason_summary: parsed.data.reasonSummary,
      recommended_action: parsed.data.recommendedAction,
      status: parsed.data.status,
      resumed_focus: parsed.data.resumedFocus,
      effectiveness_rating: parsed.data.effectivenessRating ?? null,
      recovery_seconds: parsed.data.recoverySeconds,
      notes: parsed.data.notes || null,
      is_demo: false,
      created_at: new Date().toISOString(),
    };
    db.recoveryOutcomes.unshift(row);
    await writeLocalDb(db);
    revalidatePath("/", "layout");
    return { success: true, message: "Recovery outcome saved locally.", data: row };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { data, error } = await supabase
    .from("recovery_outcomes")
    .insert({
      user_id: user.id,
      distraction_id: parsed.data.distractionId || null,
      activity_id: parsed.data.activityId || null,
      session_id: parsed.data.sessionId || null,
      reason_summary: parsed.data.reasonSummary,
      recommended_action: parsed.data.recommendedAction,
      status: parsed.data.status,
      resumed_focus: parsed.data.resumedFocus,
      effectiveness_rating: parsed.data.effectivenessRating ?? null,
      recovery_seconds: parsed.data.recoverySeconds,
      notes: parsed.data.notes || null,
      is_demo: false,
    })
    .select("*")
    .single();

  if (error) return { success: false, error: error.message };

  await syncUserQuestProgress(user.id);
  revalidatePath("/", "layout");
  return { success: true, message: "Recovery outcome recorded.", data };
}
