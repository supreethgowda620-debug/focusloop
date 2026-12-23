import Link from "next/link";
import {
  ArrowRight,
  Fingerprint,
  Sparkles,
  LifeBuoy,
  Trophy,
  Timer,
  BarChart3,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const PILLARS = [
  {
    icon: Fingerprint,
    title: "Distraction DNA",
    description:
      "Builds your personal focus fingerprint by clustering recurring triggers, distraction categories, and vulnerable hours.",
    accent: "text-pink-300 border-pink-400/25 bg-pink-500/10",
  },
  {
    icon: Sparkles,
    title: "Focus Forecast",
    description:
      "Transparent rule-based analysis of your historical sessions that highlights likely focus peaks and risky time windows.",
    accent: "text-cyan-300 border-cyan-400/25 bg-cyan-500/10",
  },
  {
    icon: LifeBuoy,
    title: "Instant Focus Rescue",
    description:
      "Captures what broke your flow, runs a guided breathing or micro-task reset, and measures your bounce-back success.",
    accent: "text-emerald-300 border-emerald-400/25 bg-emerald-500/10",
  },
  {
    icon: Trophy,
    title: "Focus Quest",
    description:
      "Daily & weekly consistency challenges, streak anchors, and achievement badges that reward sustainable study habits.",
    accent: "text-amber-300 border-amber-400/25 bg-amber-500/10",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#12080e]/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <Badge variant="cyan" className="px-3 py-1 text-xs">
                <Sparkles className="h-3 w-3" />
                Intelligent Student Focus & Recovery Platform
              </Badge>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-[#f8f2f5]">
                Stop just counting screen time.{" "}
                <span className="gradient-text">Recover your focus.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#c7b1bd] leading-relaxed max-w-2xl">
                FocusLoop does not just measure how much time students spend on their devices.
                It helps you understand <span className="text-white font-medium">why</span> you get distracted,
                anticipate difficult study periods, and bounce back faster with adaptive recovery loops.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href="/register">
                  <Button size="lg">
                    Create Student Account
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="secondary" size="lg">
                    Sign In to Dashboard
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-[#a58d9a]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-cyan-300" />
                  PostgreSQL + Row Level Security
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-pink-300" />
                  Real-time personalized analytics
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="h-4 w-4 text-emerald-300" />
                  Zero clutter, student-first workflow
                </span>
              </div>
            </div>

            {/* Glass Preview Card */}
            <div className="lg:col-span-5">
              <div className="glass-panel rounded-3xl p-6 space-y-5 relative overflow-hidden">
                <div className="absolute -top-24 -right-24 h-52 w-52 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -left-24 h-52 w-52 rounded-full bg-pink-500/20 blur-3xl pointer-events-none" />

                <div className="flex items-center justify-between relative">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-cyan-300 font-semibold">
                      Focus Loop Cycle
                    </p>
                    <h2 className="text-lg font-semibold text-white mt-0.5">
                      How FocusLoop Works
                    </h2>
                  </div>
                  <Badge variant="magenta">4-Step Loop</Badge>
                </div>

                <div className="space-y-3 relative">
                  {[
                    { step: "01", title: "Focus Timer & Tracking", sub: "Run sprints & record screen time across apps.", color: "text-cyan-300" },
                    { step: "02", title: "Log the Real Trigger", sub: "Capture category, severity & why focus broke.", color: "text-pink-300" },
                    { step: "03", title: "Analyze DNA & Forecast", sub: "Reveal peak focus hours & vulnerable windows.", color: "text-purple-300" },
                    { step: "04", title: "Instant Focus Rescue", sub: "Breathe, shrink the task, resume & track success.", color: "text-emerald-300" },
                  ].map((row) => (
                    <div
                      key={row.step}
                      className="flex items-start gap-3.5 rounded-2xl bg-black/25 border border-white/[0.08] p-3.5"
                    >
                      <span className={`font-mono text-xs font-bold mt-0.5 ${row.color}`}>
                        {row.step}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-white">{row.title}</p>
                        <p className="text-xs text-[#9e8894] mt-0.5">{row.sub}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex items-center justify-between text-xs text-[#9e8894] relative">
                  <span className="inline-flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5 text-cyan-300" />
                    Built with Next.js, TypeScript & Supabase
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Four Differentiating Features */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-24">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-pink-300 mb-2">
              Signature Intelligence Modules
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Four engines built to turn insight into recovery
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="glass-panel glass-panel-hover rounded-2xl p-6 flex flex-col">
                  <div className={`h-11 w-11 rounded-xl border flex items-center justify-center mb-4 ${item.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-white mb-2">{item.title}</h3>
                  <p className="text-xs text-[#b098a5] leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] py-8 px-5 sm:px-8 text-center text-xs text-[#8d7482]">
        FocusLoop — Intelligent Student Focus & Digital Distraction Recovery Platform • Next.js App Router, Supabase PostgreSQL & Recharts
      </footer>
    </div>
  );
}
