"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Silently refreshes Server Component data every 30 seconds while the tab is
 * visible so live Windows PC and Android Digital Wellbeing syncs appear
 * automatically across Dashboard, Screen Time, Distraction Journal, DNA,
 * Forecast, Quest, Analytics, and Reports without manual reloading.
 */
export function AutoRefresh({ intervalMs = 30000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [router, intervalMs]);

  return null;
}
