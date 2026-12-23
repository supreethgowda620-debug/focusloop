"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { signInAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await signInAction({ email, password });
    setLoading(false);

    if (!res.success) {
      toast.error(res.error ?? "Unable to sign in.");
      return;
    }
    toast.success(res.message ?? "Signed in.");
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-white">Welcome back</h1>
        <p className="text-xs text-[#a9919f]">
          Sign in to access your focus sessions, Distraction DNA & weekly insights.
        </p>
      </div>

      <GoogleSignInButton label="Continue with Google" />

      <div className="relative flex items-center gap-3 text-[11px] text-[#8d7482]">
        <div className="h-px flex-1 bg-white/[0.1]" />
        <span>or sign in with email</span>
        <div className="h-px flex-1 bg-white/[0.1]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="login-email">Email address</Label>
          <Input
            id="login-email"
            type="email"
            placeholder="student@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </div>
        <div>
          <Label htmlFor="login-password">Password</Label>
          <Input
            id="login-password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/5 p-3 text-[11px] text-cyan-100/85 flex items-start gap-2">
        <Sparkles className="h-4 w-4 text-cyan-300 shrink-0 mt-0.5" />
        <span>
          Want sample records to explore charts after signing in? Use the optional{" "}
          <strong className="text-white">Load Demo Dataset</strong> tool inside Settings.
        </span>
      </div>

      <p className="text-center text-xs text-[#a9919f]">
        New to FocusLoop?{" "}
        <Link href="/register" className="text-cyan-300 font-medium hover:underline">
          Create a student account
        </Link>
      </p>
    </div>
  );
}
