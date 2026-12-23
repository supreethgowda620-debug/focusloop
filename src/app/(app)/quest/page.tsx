import { Trophy, Flame, Award, Zap, Target, CheckCircle2, Lock, Sparkles } from "lucide-react";
import { loadActiveDataset } from "@/lib/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Progress } from "@/components/ui/primitives";
import { formatMinutes, getDateKey, getWeekKey, levelFromXp } from "@/lib/utils";

export default async function FocusQuestPage() {
  const { data } = await loadActiveDataset();

  const progress = data?.progress;
  const totalXp = progress?.total_xp ?? 0;
  const levelInfo = levelFromXp(totalXp);

  const todayKey = getDateKey(new Date());
  const weekKey = getWeekKey(new Date());

  const ucMap = new Map(
    (data?.userChallenges ?? []).map((uc) => [`${uc.challenge_id}:${uc.period_key}`, uc])
  );
  const unlockedIds = new Set((data?.userAchievements ?? []).map((ua) => ua.achievement_id));

  const dailyChallenges = (data?.challenges ?? []).filter((c) => c.scope === "daily");
  const weeklyChallenges = (data?.challenges ?? []).filter((c) => c.scope === "weekly");
  const achievements = data?.achievements ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Consistency Over Burnout"
        title="Focus Quest"
        description="Earn XP, unlock badges, and build personal records by showing up consistently and recovering from distractions — never by overworking."
      />

      {/* Level & Records Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 relative overflow-hidden">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none" />
          <div className="relative space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-cyan-500/25 to-pink-500/25 border border-cyan-400/35 flex items-center justify-center text-cyan-200 font-mono text-lg font-bold">
                  L{levelInfo.level}
                </div>
                <div>
                  <p className="text-xs text-[#a58d9a]">Current Focus Level</p>
                  <h2 className="text-2xl font-bold text-white">Level {levelInfo.level} Builder</h2>
                </div>
              </div>
              <Badge variant="cyan" className="font-mono">
                <Zap className="h-3 w-3" /> {totalXp} XP
              </Badge>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#cbb9c3]">
                <span>Progress to Level {levelInfo.level + 1}</span>
                <span className="font-mono">{levelInfo.currentXp} / {levelInfo.nextLevelXp} XP</span>
              </div>
              <Progress value={levelInfo.progressPct} color="cyan" />
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-black/25 border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-[#a58d9a] flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-amber-300" /> Current Streak
            </p>
            <p className="text-2xl font-bold font-mono text-white mt-1">
              {progress?.current_streak ?? 0}d
            </p>
          </div>
          <div className="rounded-xl bg-black/25 border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-[#a58d9a] flex items-center gap-1">
              <Trophy className="h-3.5 w-3.5 text-pink-300" /> Best Streak
            </p>
            <p className="text-2xl font-bold font-mono text-white mt-1">
              {progress?.longest_streak ?? 0}d
            </p>
          </div>
          <div className="rounded-xl bg-black/25 border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-[#a58d9a]">Best Session</p>
            <p className="text-2xl font-bold font-mono text-cyan-200 mt-1">
              {formatMinutes(progress?.personal_best_session_minutes ?? 0)}
            </p>
          </div>
          <div className="rounded-xl bg-black/25 border border-white/[0.08] p-3.5">
            <p className="text-[11px] text-[#a58d9a]">Best Day</p>
            <p className="text-2xl font-bold font-mono text-emerald-200 mt-1">
              {formatMinutes(progress?.personal_best_daily_minutes ?? 0)}
            </p>
          </div>
        </Card>
      </div>

      {/* Daily & Weekly Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-cyan-300" />
              <CardTitle>Daily Challenges</CardTitle>
            </div>
            <CardDescription>Refreshes every day ({todayKey})</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {dailyChallenges.length === 0 ? (
              <EmptyState
                icon={<Sparkles className="h-5 w-5" />}
                title="Run schema.sql to load challenges"
                description="Seeded daily and weekly challenges appear automatically once your Supabase schema is installed."
              />
            ) : (
              dailyChallenges.map((c) => {
                const state = ucMap.get(`${c.id}:${todayKey}`);
                const prog = state?.current_progress ?? 0;
                const pct = Math.min(100, Math.round((prog / c.target_value) * 100));
                return (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      state?.completed
                        ? "border-emerald-400/35 bg-emerald-500/[0.08]"
                        : "border-white/[0.08] bg-black/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white flex items-center gap-1.5">
                        {state?.completed && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
                        {c.title}
                      </p>
                      <Badge variant={state?.completed ? "emerald" : "cyan"}>+{c.xp_reward} XP</Badge>
                    </div>
                    <p className="text-xs text-[#a58d9a]">{c.description}</p>
                    <div className="flex items-center gap-3">
                      <Progress value={pct} color={state?.completed ? "emerald" : "cyan"} className="flex-1" />
                      <span className="text-[11px] font-mono text-[#cbb9c3] shrink-0">
                        {prog}/{c.target_value}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-pink-300" />
              <CardTitle>Weekly Challenges</CardTitle>
            </div>
            <CardDescription>Consistency milestones for {weekKey}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {weeklyChallenges.map((c) => {
              const state = ucMap.get(`${c.id}:${weekKey}`);
              const prog = state?.current_progress ?? 0;
              const pct = Math.min(100, Math.round((prog / c.target_value) * 100));
              return (
                <div
                  key={c.id}
                  className={`rounded-xl border p-3.5 space-y-2 ${
                    state?.completed
                      ? "border-emerald-400/35 bg-emerald-500/[0.08]"
                      : "border-white/[0.08] bg-black/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white flex items-center gap-1.5">
                      {state?.completed && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
                      {c.title}
                    </p>
                    <Badge variant={state?.completed ? "emerald" : "magenta"}>+{c.xp_reward} XP</Badge>
                  </div>
                  <p className="text-xs text-[#a58d9a]">{c.description}</p>
                  <div className="flex items-center gap-3">
                    <Progress value={pct} color={state?.completed ? "emerald" : "magenta"} className="flex-1" />
                    <span className="text-[11px] font-mono text-[#cbb9c3] shrink-0">
                      {prog}/{c.target_value}
                    </span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Achievement Badges */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-300" />
            <CardTitle>Achievement Badges</CardTitle>
          </div>
          <CardDescription>
            {unlockedIds.size} of {achievements.length} unlocked
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {achievements.map((ach) => {
              const unlocked = unlockedIds.has(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl border p-4 space-y-2 transition-all ${
                    unlocked
                      ? "border-cyan-400/35 bg-gradient-to-br from-cyan-500/12 to-pink-500/10"
                      : "border-white/[0.08] bg-black/20 opacity-65"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                        unlocked ? "bg-cyan-500/20 text-cyan-200" : "bg-white/[0.05] text-[#8d7482]"
                      }`}
                    >
                      {unlocked ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                    </div>
                    <Badge
                      variant={
                        ach.rarity === "epic" ? "magenta" : ach.rarity === "rare" ? "cyan" : "default"
                      }
                    >
                      {ach.rarity}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-white">{ach.title}</p>
                  <p className="text-xs text-[#a58d9a] leading-relaxed">{ach.description}</p>
                  <p className="text-[11px] font-mono text-cyan-300">+{ach.xp_reward} XP</p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
