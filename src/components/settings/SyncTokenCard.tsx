"use client";

import React, { useState } from "react";
import { Smartphone, Copy, Check, Eye, EyeOff, RefreshCw, KeyRound, Laptop } from "lucide-react";
import { toast } from "sonner";
import { regenerateSyncTokenAction } from "@/lib/actions/profile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const SITE_URL = "https://focusloop-five.vercel.app";

export function SyncTokenCard({ initialToken }: { initialToken: string | null }) {
  const [token, setToken] = useState(initialToken ?? "");
  const [visible, setVisible] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);

  const endpoint = `${SITE_URL}/api/wellbeing-sync`;

  async function copyText(id: string, value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(id);
      toast.success(`${label} copied.`);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Copy failed — select manually.");
    }
  }

  async function handleRotate() {
    setRotating(true);
    const res = await regenerateSyncTokenAction();
    setRotating(false);
    if (!res.success) {
      toast.error(res.error ?? "Could not generate sync key.");
      return;
    }
    setToken(res.data?.token ?? "");
    setVisible(true);
    toast.success("New device sync key generated. Update your phone/PC collector if needed.");
  }

  const macroBody = JSON.stringify(
    {
      source: "webhook",
      appName: "{app_name}",
      minutes: 10,
    },
    null,
    2
  );

  const windowsCmd = `powershell -ExecutionPolicy Bypass -File .\\scripts\\windows-collector.ps1 -ApiUrl "${endpoint}" -SyncToken "${token || "YOUR_SYNC_KEY"}"`;

  return (
    <Card className="lg:col-span-12 border-cyan-400/25">
      <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0">
        <div>
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-cyan-300" />
            <CardTitle>Automatic Digital Wellbeing &amp; Device Auto-Sync</CardTitle>
            <Badge variant={token ? "emerald" : "amber"}>
              {token ? "Ready" : "Run Migration"}
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Zero manual entry: connect the Android Companion App, MacroDroid/Tasker, or Windows Collector using your private per-user sync key.
          </CardDescription>
        </div>

        <Button variant="secondary" size="sm" onClick={handleRotate} disabled={rotating}>
          <RefreshCw className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`} />
          {token ? "Regenerate Key" : "Generate Sync Key"}
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Token Field */}
        <div className="rounded-xl border border-white/[0.1] bg-black/30 p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
              Your Private Sync Key (header: x-focusloop-sync-key)
            </span>
            <div className="flex items-center gap-1.5">
              <Button variant="ghost" size="sm" onClick={() => setVisible((v) => !v)} disabled={!token}>
                {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {visible ? "Hide" : "Reveal"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!token}
                onClick={() => copyText("token", token, "Sync Key")}
              >
                {copiedKey === "token" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                Copy Key
              </Button>
            </div>
          </div>
          <code className="block font-mono text-xs text-white break-all select-all">
            {!token
              ? "Click 'Generate Sync Key' after running supabase/schema_sync_keys.sql in Supabase SQL Editor."
              : visible
                ? token
                : `${token.slice(0, 6)}••••••••••••••••••••••••••••••••••${token.slice(-6)}`}
          </code>
        </div>

        {/* 3 Auto-Sync Channels */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Smartphone className="h-4 w-4 text-emerald-300" />
              Android Companion App
            </div>
            <p className="text-xs text-[#a58d9a] leading-relaxed">
              Open the <code className="font-mono text-cyan-200">android-companion/</code> project in Android Studio to install the FocusLoop APK. Grant <strong>Usage Access</strong> once and paste your Sync Key—it syncs real Digital Wellbeing usage every 15 minutes automatically.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => copyText("url", endpoint, "Sync URL")}
            >
              {copiedKey === "url" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy Endpoint URL
            </Button>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Smartphone className="h-4 w-4 text-pink-300" />
              MacroDroid / Tasker Webhook
            </div>
            <p className="text-xs text-[#a58d9a] leading-relaxed">
              Send an automated HTTP <strong>POST</strong> to <code className="font-mono text-white">/api/wellbeing-sync</code> with header <code className="font-mono text-cyan-200">x-focusloop-sync-key</code> and this JSON body:
            </p>
            <pre className="text-[10.5px] font-mono text-[#e8dce2] bg-black/40 border border-white/[0.08] rounded-lg p-2 overflow-x-auto">
              {macroBody}
            </pre>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => copyText("macro", macroBody, "Webhook JSON")}
            >
              {copiedKey === "macro" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy JSON Body
            </Button>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Laptop className="h-4 w-4 text-cyan-300" />
              Windows PC Auto-Sync
            </div>
            <p className="text-xs text-[#a58d9a] leading-relaxed">
              Run the Windows collector in cloud mode to stream real PC app usage directly to your live account so it appears on your phone automatically:
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => copyText("win", windowsCmd, "Windows Cloud Command")}
            >
              {copiedKey === "win" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy PowerShell Command
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
