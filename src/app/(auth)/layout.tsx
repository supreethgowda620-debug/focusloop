import Link from "next/link";
import { ArrowRight, AlertCircle } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseServerConfigured();

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-10 relative">
      <div className="absolute top-12 left-1/4 h-72 w-72 rounded-full bg-pink-600/15 blur-[110px] pointer-events-none" />
      <div className="absolute bottom-12 right-1/4 h-72 w-72 rounded-full bg-cyan-500/15 blur-[110px] pointer-events-none" />

      <Link href="/" className="mb-8 relative z-10">
        <BrandLogo />
      </Link>

      <div className="w-full max-w-md glass-panel rounded-3xl p-7 sm:p-8 relative z-10">
        {!configured && (
          <div className="mb-5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-200">Supabase isn&apos;t connected yet</p>
                <p className="text-[11px] text-amber-100/80 mt-0.5 leading-relaxed">
                  Add <code className="font-mono bg-black/30 px-1 rounded">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                  <code className="font-mono bg-black/30 px-1 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                  <code className="font-mono bg-black/30 px-1 rounded">.env.local</code> to enable accounts &amp; saving.
                </p>
              </div>
            </div>
            <Link
              href="/screentime"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-200 hover:text-white bg-cyan-500/15 border border-cyan-400/30 rounded-lg px-2.5 py-1.5 transition-colors"
            >
              Open Live Screen Time Dashboard Now <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        )}
        {children}
      </div>

      <p className="mt-6 text-xs text-[#8d7482] relative z-10">
        Secured with Supabase Auth & PostgreSQL Row Level Security
      </p>
    </div>
  );
}
