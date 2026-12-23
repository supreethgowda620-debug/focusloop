import { createClient, isSupabaseServerConfigured } from "./supabase/server";
import { loadLocalDataset } from "./local-db";
import type { UserDataset } from "./types";

export async function getAuthenticatedUser() {
  if (!isSupabaseServerConfigured()) return { user: null, configured: false };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { user, configured: true };
}

export async function loadUserDataset(userId: string): Promise<UserDataset> {
  if (!isSupabaseServerConfigured()) {
    return loadLocalDataset();
  }
  const supabase = await createClient();

  const [
    profileRes,
    sessionsRes,
    screenTimeRes,
    distractionsRes,
    recoveryActivitiesRes,
    recoveryOutcomesRes,
    challengesRes,
    userChallengesRes,
    achievementsRes,
    userAchievementsRes,
    progressRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("focus_sessions")
      .select("*")
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(300),
    supabase
      .from("screen_time_records")
      .select("*")
      .eq("user_id", userId)
      .order("record_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("distraction_records")
      .select("*")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false })
      .limit(300),
    supabase.from("recovery_activities").select("*").order("title", { ascending: true }),
    supabase
      .from("recovery_outcomes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("challenges").select("*").order("scope", { ascending: true }),
    supabase.from("user_challenges").select("*").eq("user_id", userId),
    supabase.from("achievements").select("*").order("requirement_value", { ascending: true }),
    supabase.from("user_achievements").select("*").eq("user_id", userId),
    supabase.from("user_progress").select("*").eq("user_id", userId).maybeSingle(),
  ]);

  return {
    profile: profileRes.data ?? null,
    sessions: sessionsRes.data ?? [],
    screenTime: screenTimeRes.data ?? [],
    distractions: distractionsRes.data ?? [],
    recoveryActivities: recoveryActivitiesRes.data ?? [],
    recoveryOutcomes: recoveryOutcomesRes.data ?? [],
    challenges: challengesRes.data ?? [],
    userChallenges: userChallengesRes.data ?? [],
    achievements: achievementsRes.data ?? [],
    userAchievements: userAchievementsRes.data ?? [],
    progress: progressRes.data ?? null,
  };
}

export async function loadActiveDataset(): Promise<{
  data: UserDataset;
  configured: boolean;
  email: string;
}> {
  const { user, configured } = await getAuthenticatedUser();
  if (!configured) {
    const local = await loadLocalDataset();
    return { data: local, configured: false, email: local.profile?.email ?? "local@focusloop.app" };
  }
  if (!user) {
    const local = await loadLocalDataset();
    return {
      data: {
        ...local,
        sessions: [],
        screenTime: [],
        distractions: [],
        recoveryOutcomes: [],
        userChallenges: [],
        userAchievements: [],
      },
      configured: true,
      email: "",
    };
  }
  const data = await loadUserDataset(user.id);
  return { data, configured: true, email: user.email ?? "" };
}
