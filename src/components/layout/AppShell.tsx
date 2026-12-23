"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Timer,
  Smartphone,
  NotebookPen,
  Fingerprint,
  Sparkles,
  LifeBuoy,
  Trophy,
  BarChart3,
  FileText,
  Settings,
  LogOut,
  Menu,
  X,
  Flame,
} from "lucide-react";
import { SIDEBAR_NAV_ITEMS } from "@/lib/constants";
import { signOutAction } from "@/lib/actions/auth";
import { BrandLogo } from "./BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InstallAppButton } from "@/components/pwa/PwaRegistrar";
import { AutoRefresh } from "@/components/layout/AutoRefresh";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  timer: Timer,
  smartphone: Smartphone,
  "notebook-pen": NotebookPen,
  fingerprint: Fingerprint,
  sparkles: Sparkles,
  "life-buoy": LifeBuoy,
  trophy: Trophy,
  "bar-chart-3": BarChart3,
  "file-text": FileText,
  settings: Settings,
};

const GROUPS: Array<"Core" | "Intelligence" | "Insights"> = [
  "Core",
  "Intelligence",
  "Insights",
];

export function AppShell({
  userName,
  userEmail,
  currentStreak,
  level,
  supabaseConfigured,
  children,
}: {
  userName: string;
  userEmail: string;
  currentStreak: number;
  level: number;
  supabaseConfigured: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = userName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-white/[0.08] flex items-center justify-between">
        <Link href="/dashboard" onClick={onNavigate}>
          <BrandLogo />
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="lg:hidden p-1.5 rounded-lg text-[#cbb9c3] hover:text-white hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary navigation">
        {GROUPS.map((group) => (
          <div key={group}>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8d7482]">
              {group}
            </p>
            <div className="space-y-1">
              {SIDEBAR_NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const Icon = ICON_MAP[item.icon] ?? LayoutDashboard;
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group flex items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150",
                      active
                        ? "bg-gradient-to-r from-cyan-500/18 via-pink-500/10 to-transparent text-white border border-cyan-400/25 shadow-[inset_2px_0_0_#22d3ee]"
                        : "text-[#bfa9b5] hover:text-white hover:bg-white/[0.06] border border-transparent"
                    )}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active
                            ? "text-cyan-300"
                            : "text-[#9c8492] group-hover:text-cyan-200"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={cn(
                          "text-[9.5px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md",
                          item.badge === "DNA"
                            ? "bg-pink-500/20 text-pink-200 border border-pink-400/25"
                            : "bg-cyan-500/15 text-cyan-200 border border-cyan-400/25"
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3.5 border-t border-white/[0.08] space-y-2.5">
        <div className="rounded-xl bg-gradient-to-br from-[#3a1324]/80 to-[#141e26]/80 border border-white/[0.09] p-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-cyan-500/30 to-pink-500/30 border border-white/15 flex items-center justify-center text-xs font-bold text-white shrink-0">
              {initials || "ST"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{userName}</p>
              <p className="text-[11px] text-[#9e8894] truncate">{userEmail}</p>
            </div>
          </div>
          <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-white/[0.08] text-[11px]">
            <span className="inline-flex items-center gap-1 text-amber-300 font-medium tabular-nums">
              <Flame className="h-3.5 w-3.5" /> {currentStreak}d streak
            </span>
            <Badge variant="cyan">Lv. {level}</Badge>
          </div>
        </div>

        <form action={signOutAction}>
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            className="w-full justify-start text-[#bfa9b5] hover:text-rose-200 hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      <AutoRefresh intervalMs={30000} />
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen bg-[#150a11]/88 backdrop-blur-xl border-r border-white/[0.08] z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[276px] max-w-[85vw] h-full bg-[#160a12] border-r border-white/[0.12] z-10">
            {renderSidebarContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between border-b border-white/[0.08] bg-[#12090f]/75 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#cbb9c3] hover:text-white hover:bg-white/10"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#a58d9a]">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <span>Understand why you drift. Recover faster.</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <InstallAppButton />
            <Link href="/timer">
              <Button variant="secondary" size="sm">
                <Timer className="h-3.5 w-3.5 text-cyan-300" />
                <span className="hidden sm:inline">Focus Timer</span>
              </Button>
            </Link>
            <Link href="/rescue">
              <Button variant="magenta" size="sm">
                <LifeBuoy className="h-3.5 w-3.5" />
                <span>Instant Rescue</span>
              </Button>
            </Link>
          </div>
        </header>

        {!supabaseConfigured && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.08] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-cyan-100/90">
              <span className="h-2 w-2 rounded-full bg-cyan-300 animate-pulse shrink-0" />
              <span>
                <strong className="text-white">Local Live Mode</strong> — All saves, charts &amp; Windows live sync work right now on localhost. Add Supabase keys in <code className="font-mono bg-black/30 px-1 rounded">.env.local</code> anytime to switch to cloud PostgreSQL.
              </span>
            </div>
            <Link href="/settings" className="text-cyan-200 font-semibold hover:text-white underline-offset-2 hover:underline shrink-0">
              Settings / Demo Data
            </Link>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto animate-fade-in-up">
          {children}
        </main>
      </div>
    </div>
  );
}
