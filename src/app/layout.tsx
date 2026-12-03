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
import { AuthProvider } from "@/features/auth/auth-provider";

import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const bowlby = Bowlby_One({ subsets: ["latin"], weight: "400", variable: "--font-bowlby" });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka" });
const sono = Sono({ subsets: ["latin"], variable: "--font-sono" });
const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-space-mono" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://www.keysmash.me"),
  title: {
    default: "KEYSMASH: Free Typing Speed Test (WPM)",
    template: "%s | KEYSMASH",
  },
  description:
    "Free typing speed test. Check your WPM and accuracy with KEYSMASH, a loud, offline-first typing test built for flow.",
  openGraph: {
    title: "KEYSMASH: Free Typing Speed Test",
    description: "How fast can you type? Find out your WPM.",
    url: "/",
    siteName: "KEYSMASH",
    type: "website",
  },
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
            <AuthProvider>
              <AppShell>{children}</AppShell>
            </AuthProvider>
          </SettingsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
