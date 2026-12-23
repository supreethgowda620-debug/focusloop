import type {
  DistractionCategory,
  RecoveryActivity,
  TriggerSource,
} from "../types";

export interface RescueRecommendation {
  activity: RecoveryActivity;
  matchScore: number;
  whyThisFits: string;
  microTaskPrompts: string[];
}

export function recommendRecoveryActivities(
  activities: RecoveryActivity[],
  category: DistractionCategory,
  trigger: TriggerSource,
  reasonText: string
): RescueRecommendation[] {
  const lowerReason = reasonText.toLowerCase();

  const ranked = activities.map((activity) => {
    let score = 40;
    const reasons: string[] = [];

    if (activity.target_categories.includes(category)) {
      score += 28;
      reasons.push(`designed for ${category} interruptions`);
    }
    if (activity.target_triggers.includes(trigger)) {
      score += 22;
      reasons.push(`counteracts ${trigger.toLowerCase()} triggers`);
    }
    if (lowerReason.includes("tired") || lowerReason.includes("sleep") || lowerReason.includes("fatigue")) {
      if (activity.activity_type === "movement" || activity.activity_type === "breathing") {
        score += 14;
        reasons.push("matches signs of mental fatigue");
      }
    }
    if (lowerReason.includes("hard") || lowerReason.includes("stuck") || lowerReason.includes("overwhelm") || lowerReason.includes("exam")) {
      if (activity.activity_type === "task_split") {
        score += 20;
        reasons.push("lowers overwhelm via a tiny first step");
      }
    }
    if (lowerReason.includes("notif") || lowerReason.includes("ping") || lowerReason.includes("group") || lowerReason.includes("reel")) {
      if (activity.activity_type === "digital_reset" || activity.activity_type === "environment") {
        score += 16;
        reasons.push("cuts off the recurring alert loop");
      }
    }

    const microTaskPrompts =
      activity.activity_type === "task_split"
        ? [
            "Open the exact file or textbook page you paused on.",
            "Finish just 1 definition, paragraph, or sub-problem.",
            "Start a 10-minute ignition timer — stop guilt-free when it rings.",
          ]
        : [
            "Close every non-essential tab before resuming.",
            "Take one slow breath and name the next single sentence or line of code.",
            "Resume with a shorter 15-minute focus sprint if energy feels low.",
          ];

    return {
      activity,
      matchScore: Math.min(99, score),
      whyThisFits:
        reasons.length > 0
          ? `Recommended because it is ${reasons.join(" and ")}.`
          : "Balanced attention reset suitable for any quick interruption recovery.",
      microTaskPrompts,
    };
  });

  return ranked.sort((a, b) => b.matchScore - a.matchScore);
}
