import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0f0a0e",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "FocusLoop — Intelligent Student Focus & Distraction Recovery",
  description:
    "FocusLoop does not just measure how much time students spend on their devices. It helps them understand why they get distracted and how to recover their focus.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/favicon-64.png", sizes: "64x64", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FocusLoop",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased min-h-screen selection:bg-cyan-500/30 selection:text-cyan-100">
        <PwaRegistrar />
        {children}
        <Toaster
          position="top-right"
          richColors
          theme="dark"
          toastOptions={{
            style: {
              background: "rgba(30, 14, 23, 0.94)",
              border: "1px solid rgba(255, 220, 235, 0.14)",
              color: "#f8f2f5",
              backdropFilter: "blur(12px)",
            },
          }}
        />
      </body>
    </html>
  );
}
