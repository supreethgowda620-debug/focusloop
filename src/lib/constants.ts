import type { DistractionCategory, ScreenTimeCategory, TriggerSource } from "./types";

export const SCREEN_TIME_CATEGORIES: ScreenTimeCategory[] = [
  "Social Media",
  "Messaging",
  "Entertainment",
  "Gaming",
  "Productivity",
  "Academic",
  "Others",
];

export const DISTRACTION_CATEGORIES: DistractionCategory[] = [
  "Social Media",
  "Messaging",
  "Entertainment",
  "Gaming",
  "Academic Drift",
  "Environment",
  "Others",
];

export const TRIGGER_SOURCES: TriggerSource[] = [
  "Notification",
  "Habit/Boredom",
  "Peer/Message",
  "Fatigue",
  "Stress/Overwhelm",
  "Environment",
  "Curiosity",
  "Other",
];

export const CATEGORY_COLORS: Record<string, string> = {
  "Social Media": "#ec4899",
  Messaging: "#22d3ee",
  Entertainment: "#a855f7",
  Gaming: "#f97316",
  "Academic Drift": "#eab308",
  Environment: "#10b981",
  Productivity: "#14b8a6",
  Academic: "#38bdf8",
  Others: "#94a3b8",
};

export const TIMER_PRESETS = [
  { label: "Micro Sprint", minutes: 15, breakMinutes: 3, hint: "Best when energy is low" },
  { label: "Pomodoro", minutes: 25, breakMinutes: 5, hint: "Balanced classic cycle" },
  { label: "Deep Block", minutes: 45, breakMinutes: 8, hint: "Problem sets & coding" },
  { label: "Flow State", minutes: 60, breakMinutes: 10, hint: "Exam revision & labs" },
];

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  group: "Core" | "Intelligence" | "Insights";
  badge?: string;
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: "layout-dashboard", group: "Core" },
  { label: "Focus Timer", href: "/timer", icon: "timer", group: "Core" },
  { label: "Screen Time", href: "/screentime", icon: "smartphone", group: "Core" },
  { label: "Distraction Journal", href: "/distractions", icon: "notebook-pen", group: "Core" },
  { label: "Distraction DNA", href: "/distraction-dna", icon: "fingerprint", group: "Intelligence", badge: "DNA" },
  { label: "Focus Forecast", href: "/forecast", icon: "sparkles", group: "Intelligence", badge: "Beta" },
  { label: "Focus Rescue", href: "/rescue", icon: "life-buoy", group: "Intelligence" },
  { label: "Focus Quest", href: "/quest", icon: "trophy", group: "Intelligence" },
  { label: "Analytics", href: "/analytics", icon: "bar-chart-3", group: "Insights" },
  { label: "Weekly Reports", href: "/reports", icon: "file-text", group: "Insights" },
  { label: "Settings", href: "/settings", icon: "settings", group: "Insights" },
];

export const COMMON_APPS_SUGGESTIONS: Array<{ app: string; category: ScreenTimeCategory }> = [
  { app: "Instagram", category: "Social Media" },
  { app: "YouTube", category: "Entertainment" },
  { app: "WhatsApp", category: "Messaging" },
  { app: "Discord", category: "Messaging" },
  { app: "Reddit", category: "Social Media" },
  { app: "Netflix", category: "Entertainment" },
  { app: "VS Code", category: "Academic" },
  { app: "Notion", category: "Productivity" },
  { app: "X / Twitter", category: "Social Media" },
  { app: "Spotify", category: "Entertainment" },
  { app: "Anki", category: "Academic" },
  { app: "Valorant", category: "Gaming" },
];
