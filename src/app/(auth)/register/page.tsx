"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { signUpAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [academicFocus, setAcademicFocus] = useState("Computer Science");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmationMsg, setConfirmationMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setLoading(true);
    const res = await signUpAction({
      fullName,
      email,
      password,
      confirmPassword,
      academicFocus,
    });
    setLoading(false);

    if (!res.success) {
      toast.error(res.error ?? "Unable to create account.");
      return;
    }

    toast.success(res.message ?? "Account created!");
    if (res.data?.needsEmailConfirmation) {
      setConfirmationMsg(res.message ?? "Please confirm your email to sign in.");
    } else {
      router.push("/dashboard");
      router.refresh();
    }
  }

  if (confirmationMsg) {
    return (
      <div className="text-center space-y-4 py-4">
        <div className="h-12 w-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 mx-auto">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-white">Check your inbox</h2>
        <p className="text-xs text-[#bfa9b5] leading-relaxed">{confirmationMsg}</p>
        <Link href="/login">
          <Button variant="secondary" className="w-full mt-2">
            Back to Sign In
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-white">Create account</h1>
        <p className="text-xs text-[#a9919f]">
          Start mapping your distraction patterns and building resilient focus.
        </p>
      </div>

      <GoogleSignInButton label="Sign up with Google" />

      <div className="relative flex items-center gap-3 text-[11px] text-[#8d7482]">
        <div className="h-px flex-1 bg-white/[0.1]" />
        <span>or create with email</span>
        <div className="h-px flex-1 bg-white/[0.1]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <Label htmlFor="reg-name">Full name</Label>
          <Input
            id="reg-name"
            placeholder="Alex Sharma"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="reg-focus">Major / study focus</Label>
          <Input
            id="reg-focus"
            placeholder="Computer Science"
            value={academicFocus}
            onChange={(e) => setAcademicFocus(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="reg-email">Email address</Label>
          <Input
            id="reg-email"
            type="email"
            placeholder="student@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="reg-password">Password</Label>
            <Input
              id="reg-password"
              type="password"
              placeholder="Min. 6 chars"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <div>
            <Label htmlFor="reg-confirm">Confirm</Label>
            <Input
              id="reg-confirm"
              type="password"
              placeholder="Repeat password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {loading ? "Creating account..." : "Create Account"}
        </Button>
      </form>

      <p className="text-center text-xs text-[#a9919f]">
        Already registered?{" "}
        <Link href="/login" className="text-cyan-300 font-medium hover:underline">
          Sign in instead
        </Link>
      </p>
    </div>
  );
}
