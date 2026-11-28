import type { Metadata } from "next";
import {
  Archivo,
  Bowlby_One,
  Fredoka,
  IBM_Plex_Mono,
  JetBrains_Mono,
  Sono,
  Space_Mono,
} from "next/font/google";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell/app-shell";
import { PageLoader } from "@/components/page-loader/page-loader";
import { PwaRegistration } from "@/components/pwa/pwa-registration";
import { appearanceStorageKey } from "@/components/theme/theme-config";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { SettingsProvider } from "@/features/settings/settings-provider";

import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const bowlby = Bowlby_One({ subsets: ["latin"], weight: "400", variable: "--font-bowlby" });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka" });
const sono = Sono({ subsets: ["latin"], variable: "--font-sono" });
const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-space-mono" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: { default: "KEYSMASH: Typing Test", template: "%s | KEYSMASH: Typing Test" },
  description: "A loud, offline-first typing test built for flow.",
};

const restoreAppearance = `
  try {
    const saved = JSON.parse(localStorage.getItem(${JSON.stringify(appearanceStorageKey)}) || "null");
    if (saved && (saved.theme === "brutal" || saved.theme === "playful")) {
      document.documentElement.dataset.theme = saved.theme;
      document.documentElement.dataset.variant = String(
        Number.isInteger(saved.variant) ? Math.min(Math.max(saved.variant, 0), 4) : 0
      );
    }
  } catch {}

  window.addEventListener("DOMContentLoaded", () => {
    const loader = document.getElementById("keysmash-loader");
    if (!loader) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minimumDisplay = reducedMotion ? 180 : 520;
    window.setTimeout(() => {
      loader.dataset.leaving = "true";
      window.setTimeout(() => loader.remove(), reducedMotion ? 0 : 180);
    }, Math.max(0, minimumDisplay - performance.now()));
  });
`;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const fontVariables = [archivo.variable, bowlby.variable, fredoka.variable, sono.variable, spaceMono.variable, jetbrainsMono.variable, plexMono.variable].join(" ");

  return (
    <html
      lang="en"
      className={fontVariables}
      data-theme="brutal"
      data-variant="0"
      suppressHydrationWarning
    >
      <head><script dangerouslySetInnerHTML={{ __html: restoreAppearance }} /></head>
      <body>
        <PageLoader />
        <noscript><style>{"#keysmash-loader{display:none!important}"}</style></noscript>
        <PwaRegistration />
        <ThemeProvider>
          <SettingsProvider>
            <AppShell>{children}</AppShell>
          </SettingsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
