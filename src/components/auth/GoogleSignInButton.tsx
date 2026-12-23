"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function GoogleSignInButton({ label = "Continue with Google" }: { label?: string }) {
  const [loading, setLoading] = useState(false);

  async function handleGoogleLogin() {
    if (!isSupabaseConfigured()) {
      toast.error(
        "Connect Supabase in .env.local and enable Google provider in Supabase Auth first."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/dashboard`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) {
        toast.error(error.message);
        setLoading(false);
      }
    } catch {
      toast.error("Could not start Google sign-in.");
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="lg"
      className="w-full bg-white/[0.08] border-white/[0.16] hover:bg-white/[0.13] text-white font-medium"
      onClick={handleGoogleLogin}
      disabled={loading}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
          />
          <path
            fill="#4285F4"
            d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.4-1.1 2.5-2.3 3.3l3.6 2.8c2.1-1.9 2.4-4.8 2.4-8.4z"
          />
          <path
            fill="#FBBC05"
            d="M6 14.1c-.3-.7-.4-1.4-.4-2.1s.1-1.4.4-2.1L2.4 7.1C1.7 8.6 1.3 10.2 1.3 12s.4 3.4 1.1 4.9L6 14.1z"
          />
          <path
            fill="#34A853"
            d="M12 21.6c2.7 0 5-.9 6.7-2.4l-3.6-2.8c-1 .7-2.2 1.1-3.1 1.1-2.5 0-4.6-1.7-5.4-4l-3.6 2.8c1.7 3.2 5.1 5.3 9 5.3z"
          />
        </svg>
      )}
      {loading ? "Redirecting to Google..." : label}
    </Button>
  );
}
