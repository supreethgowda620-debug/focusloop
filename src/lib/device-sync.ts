import fs from "fs/promises";
import path from "path";
import type { ScreenTimeCategory } from "./types";
import { getDateKey } from "./utils";

export interface LiveSwitchEvent {
  id: string;
  appName: string;
  processName: string;
  windowTitle: string;
  category: ScreenTimeCategory;
  durationSeconds: number;
  timestamp: string;
}

export interface LiveAppSummary {
  appName: string;
  processName: string;
  category: ScreenTimeCategory;
  totalSeconds: number;
  lastSeenAt: string;
}

export interface LiveDeviceSnapshot {
  dateKey: string;
  lastHeartbeatAt: string | null;
  activeApp: string | null;
  activeProcess: string | null;
  activeWindowTitle: string | null;
  activeCategory: ScreenTimeCategory | null;
  isIdle: boolean;
  apps: Record<string, LiveAppSummary>;
  recentEvents: LiveSwitchEvent[];
}

const STORE_PATH = path.join(process.cwd(), ".local-live-sync.json");
const MAX_EVENTS = 60;

export function classifyWindowsActivity(
  processName: string,
  windowTitle: string
): { appName: string; category: ScreenTimeCategory } {
  const proc = (processName || "").trim().toLowerCase();
  const title = (windowTitle || "").trim();
  const t = title.toLowerCase();

  // Browser tab intelligence using window title only (no URLs or keystrokes)
  const isBrowser =
    proc.includes("chrome") ||
    proc.includes("msedge") ||
    proc.includes("firefox") ||
    proc.includes("brave") ||
    proc.includes("opera") ||
    proc.includes("arc");

  if (isBrowser) {
    if (t.includes("instagram")) return { appName: "Instagram", category: "Social Media" };
    if (t.includes("twitter") || t.includes(" / x") || t.endsWith(" - x")) return { appName: "X / Twitter", category: "Social Media" };
    if (t.includes("reddit")) return { appName: "Reddit", category: "Social Media" };
    if (t.includes("facebook") || t.includes("threads")) return { appName: "Facebook / Threads", category: "Social Media" };
    if (t.includes("tiktok")) return { appName: "TikTok", category: "Social Media" };
    if (t.includes("snapchat")) return { appName: "Snapchat", category: "Social Media" };
    if (t.includes("linkedin")) return { appName: "LinkedIn", category: "Social Media" };

    if (t.includes("whatsapp")) return { appName: "WhatsApp Web", category: "Messaging" };
    if (t.includes("telegram")) return { appName: "Telegram Web", category: "Messaging" };
    if (t.includes("discord")) return { appName: "Discord Web", category: "Messaging" };
    if (t.includes("slack")) return { appName: "Slack", category: "Messaging" };
    if (t.includes("gmail") || t.includes("outlook")) return { appName: "Email", category: "Messaging" };

    if (t.includes("youtube")) return { appName: "YouTube", category: "Entertainment" };
    if (t.includes("netflix")) return { appName: "Netflix", category: "Entertainment" };
    if (t.includes("prime video") || t.includes("hotstar") || t.includes("disney")) return { appName: "Streaming", category: "Entertainment" };
    if (t.includes("twitch")) return { appName: "Twitch", category: "Entertainment" };
    if (t.includes("spotify")) return { appName: "Spotify", category: "Entertainment" };

    if (
      t.includes("github") ||
      t.includes("stackoverflow") ||
      t.includes("stack overflow") ||
      t.includes("mdn") ||
      t.includes("docs") ||
      t.includes("localhost") ||
      t.includes("focusloop") ||
      t.includes("supabase") ||
      t.includes("vercel") ||
      t.includes("colab") ||
      t.includes("leetcode") ||
      t.includes("geeksforgeeks") ||
      t.includes("coursera") ||
      t.includes("khan academy") ||
      t.includes("pdf")
    ) {
      return { appName: "Study Browser", category: "Academic" };
    }

    if (t.includes("notion") || t.includes("figma") || t.includes("canva") || t.includes("trello") || t.includes("linear")) {
      return { appName: "Web Productivity", category: "Productivity" };
    }

    const browserLabel = proc.includes("msedge")
      ? "Microsoft Edge"
      : proc.includes("firefox")
        ? "Firefox"
        : proc.includes("brave")
          ? "Brave"
          : "Google Chrome";
    return { appName: browserLabel, category: "Others" };
  }

  // Desktop apps
  if (proc === "code" || proc.includes("cursor") || proc.includes("antigravity") || proc.includes("pycharm") || proc.includes("intellij")) {
    return { appName: proc === "code" ? "VS Code" : processName, category: "Academic" };
  }
  if (proc.includes("windowsterminal") || proc === "powershell" || proc === "pwsh" || proc === "cmd" || proc === "wt") {
    return { appName: "Terminal", category: "Academic" };
  }
  if (proc.includes("notion") || proc.includes("obsidian") || proc.includes("winword") || proc.includes("excel") || proc.includes("powerpnt") || proc.includes("acrobat")) {
    return { appName: processName, category: "Productivity" };
  }
  if (proc.includes("whatsapp") || proc.includes("discord") || proc.includes("telegram") || proc.includes("teams") || proc.includes("slack")) {
    return { appName: processName, category: "Messaging" };
  }
  if (proc.includes("spotify") || proc.includes("vlc") || proc.includes("netflix")) {
    return { appName: processName, category: "Entertainment" };
  }
  if (
    proc.includes("valorant") ||
    proc.includes("steam") ||
    proc.includes("epicgames") ||
    proc.includes("minecraft") ||
    proc.includes("roblox") ||
    proc.includes("cs2")
  ) {
    return { appName: processName, category: "Gaming" };
  }

  return { appName: processName || "Unknown App", category: "Others" };
}

export function classifyAndroidPackage(
  packageName: string,
  appLabel?: string
): { appName: string; category: ScreenTimeCategory } {
  const pkg = (packageName || "").toLowerCase();
  const label = (appLabel || "").trim();
  const lower = `${pkg} ${label.toLowerCase()}`;

  if (lower.includes("instagram")) return { appName: label || "Instagram", category: "Social Media" };
  if (lower.includes("twitter") || pkg.includes("com.twitter")) return { appName: label || "X / Twitter", category: "Social Media" };
  if (lower.includes("reddit")) return { appName: label || "Reddit", category: "Social Media" };
  if (lower.includes("snapchat")) return { appName: label || "Snapchat", category: "Social Media" };
  if (lower.includes("facebook") || lower.includes("katana") || lower.includes("threads") || lower.includes("barcelona")) {
    return { appName: label || "Facebook / Threads", category: "Social Media" };
  }
  if (lower.includes("tiktok") || lower.includes("musically")) return { appName: label || "TikTok", category: "Social Media" };
  if (lower.includes("linkedin")) return { appName: label || "LinkedIn", category: "Social Media" };
  if (lower.includes("pinterest")) return { appName: label || "Pinterest", category: "Social Media" };

  if (lower.includes("whatsapp")) return { appName: label || "WhatsApp", category: "Messaging" };
  if (lower.includes("telegram")) return { appName: label || "Telegram", category: "Messaging" };
  if (lower.includes("discord")) return { appName: label || "Discord", category: "Messaging" };
  if (lower.includes("slack")) return { appName: label || "Slack", category: "Messaging" };
  if (lower.includes("teams")) return { appName: label || "Teams", category: "Messaging" };
  if (lower.includes("gmail") || pkg.includes(".gm") || lower.includes("outlook")) return { appName: label || "Email", category: "Messaging" };
  if (lower.includes("messaging") || lower.includes("messenger")) return { appName: label || "Messages", category: "Messaging" };

  if (lower.includes("youtube")) return { appName: label || "YouTube", category: "Entertainment" };
  if (lower.includes("netflix")) return { appName: label || "Netflix", category: "Entertainment" };
  if (lower.includes("spotify")) return { appName: label || "Spotify", category: "Entertainment" };
  if (lower.includes("hotstar") || lower.includes("primevideo") || lower.includes("disney") || lower.includes("jio")) {
    return { appName: label || "Streaming", category: "Entertainment" };
  }
  if (lower.includes("twitch")) return { appName: label || "Twitch", category: "Entertainment" };

  if (
    lower.includes("pubg") || lower.includes("bgmi") || lower.includes("freefire") ||
    lower.includes("codm") || lower.includes("supercell") || lower.includes("clash") ||
    lower.includes("roblox") || lower.includes("minecraft") || lower.includes("game") ||
    lower.includes("chess")
  ) {
    return { appName: label || packageName, category: "Gaming" };
  }

  if (
    lower.includes("notion") || lower.includes("obsidian") || lower.includes("docs") ||
    lower.includes("sheets") || lower.includes("drive") || lower.includes("acrobat") ||
    lower.includes("keep") || lower.includes("calendar") || lower.includes("evernote")
  ) {
    return { appName: label || packageName, category: "Productivity" };
  }

  if (
    lower.includes("anki") || lower.includes("coursera") || lower.includes("udemy") ||
    lower.includes("khan") || lower.includes("duolingo") || lower.includes("classroom") ||
    lower.includes("leetcode") || lower.includes("github") || lower.includes("termux")
  ) {
    return { appName: label || packageName, category: "Academic" };
  }

  return { appName: label || packageName || "Unknown App", category: "Others" };
}

function emptySnapshot(dateKey: string): LiveDeviceSnapshot {
  return {
    dateKey,
    lastHeartbeatAt: null,
    activeApp: null,
    activeProcess: null,
    activeWindowTitle: null,
    activeCategory: null,
    isIdle: false,
    apps: {},
    recentEvents: [],
  };
}

export async function readLiveSnapshot(): Promise<LiveDeviceSnapshot> {
  const today = getDateKey(new Date());
  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as LiveDeviceSnapshot;
    if (parsed.dateKey !== today) {
      return emptySnapshot(today);
    }
    return parsed;
  } catch {
    return emptySnapshot(today);
  }
}

export async function writeLiveSnapshot(snapshot: LiveDeviceSnapshot): Promise<void> {
  await fs.writeFile(STORE_PATH, JSON.stringify(snapshot, null, 2), "utf-8");
}

export async function recordLiveSample(input: {
  processName: string;
  windowTitle: string;
  durationSeconds: number;
  isIdle?: boolean;
  timestamp?: string;
}): Promise<LiveDeviceSnapshot> {
  const snapshot = await readLiveSnapshot();
  const nowIso = input.timestamp ?? new Date().toISOString();
  const secs = Math.max(1, Math.min(300, Math.round(input.durationSeconds)));
  const { appName, category } = classifyWindowsActivity(input.processName, input.windowTitle);

  snapshot.lastHeartbeatAt = nowIso;
  snapshot.isIdle = Boolean(input.isIdle);
  snapshot.activeApp = input.isIdle ? "Idle" : appName;
  snapshot.activeProcess = input.processName;
  snapshot.activeWindowTitle = input.windowTitle.slice(0, 140);
  snapshot.activeCategory = category;

  if (!input.isIdle) {
    const existing = snapshot.apps[appName];
    if (existing) {
      existing.totalSeconds += secs;
      existing.lastSeenAt = nowIso;
      existing.category = category;
    } else {
      snapshot.apps[appName] = {
        appName,
        processName: input.processName,
        category,
        totalSeconds: secs,
        lastSeenAt: nowIso,
      };
    }

    const lastEvent = snapshot.recentEvents[0];
    if (lastEvent && lastEvent.appName === appName && lastEvent.windowTitle === snapshot.activeWindowTitle) {
      lastEvent.durationSeconds += secs;
      lastEvent.timestamp = nowIso;
    } else {
      snapshot.recentEvents.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        appName,
        processName: input.processName,
        windowTitle: snapshot.activeWindowTitle || appName,
        category,
        durationSeconds: secs,
        timestamp: nowIso,
      });
      snapshot.recentEvents = snapshot.recentEvents.slice(0, MAX_EVENTS);
    }
  }

  await writeLiveSnapshot(snapshot);
  return snapshot;
}
