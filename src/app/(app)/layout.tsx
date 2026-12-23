import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getAuthenticatedUser } from "@/lib/data";
import { loadLocalDataset } from "@/lib/local-db";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, configured } = await getAuthenticatedUser();

  if (configured && !user) {
    redirect("/login");
  }

  let userName = "Student";
  let userEmail = "local@focusloop.app";
  let currentStreak = 0;
  let level = 1;

  if (!configured) {
    const local = await loadLocalDataset();
    userName = local.profile?.full_name || "Student";
    userEmail = local.profile?.email || "Local Live Workspace";
    currentStreak = local.progress?.current_streak ?? 0;
    level = local.progress?.level ?? 1;
  } else if (user) {
    const supabase = await createClient();
    const [profileRes, progressRes] = await Promise.all([
      supabase.from("profiles").select("full_name, email").eq("id", user.id).maybeSingle(),
      supabase.from("user_progress").select("current_streak, level").eq("user_id", user.id).maybeSingle(),
    ]);
    userName =
      profileRes.data?.full_name ||
      user.user_metadata?.full_name ||
      user.email?.split("@")[0] ||
      "Student";
    userEmail = profileRes.data?.email || user.email || "";
    currentStreak = progressRes.data?.current_streak ?? 0;
    level = progressRes.data?.level ?? 1;
  }

  return (
    <AppShell
      userName={userName}
      userEmail={userEmail}
      currentStreak={currentStreak}
      level={level}
      supabaseConfigured={configured}
    >
      {children}
    </AppShell>
  );
}
