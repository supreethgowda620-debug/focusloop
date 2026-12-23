"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { loginSchema, registerSchema } from "@/lib/schemas";
import type { ActionResult } from "@/lib/types";

export async function signInAction(formData: {
  email: string;
  password: string;
}): Promise<ActionResult> {
  if (!isSupabaseServerConfigured()) {
    return {
      success: false,
      error: "Supabase environment variables are not configured yet. Add them to .env.local first.",
    };
  }

  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid login details." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true, message: "Welcome back to FocusLoop." };
}

export async function signUpAction(formData: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  academicFocus?: string;
}): Promise<ActionResult<{ needsEmailConfirmation?: boolean }>> {
  if (!isSupabaseServerConfigured()) {
    return {
      success: false,
      error: "Supabase environment variables are not configured yet. Add them to .env.local first.",
    };
  }

  const parsed = registerSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid registration details." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        academic_focus: parsed.data.academicFocus ?? "General Studies",
      },
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  if (data.user && data.session) {
    // Ensure profile academic focus is persisted if trigger already ran
    await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.fullName,
        academic_focus: parsed.data.academicFocus || "General Studies",
      })
      .eq("id", data.user.id);
    revalidatePath("/", "layout");
    return { success: true, message: "Account created! Redirecting to dashboard...", data: { needsEmailConfirmation: false } };
  }

  return {
    success: true,
    message: "Account created! Please check your email to confirm your address before signing in.",
    data: { needsEmailConfirmation: true },
  };
}

export async function signOutAction() {
  if (isSupabaseServerConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
