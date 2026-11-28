import type { Metadata } from "next";
import { Archivo, Bowlby_One, Fredoka, Sono, Space_Mono } from "next/font/google";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell/app-shell";
import { ThemeProvider } from "@/components/theme/theme-provider";

import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const bowlby = Bowlby_One({ subsets: ["latin"], weight: "400", variable: "--font-bowlby" });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka" });
const sono = Sono({ subsets: ["latin"], variable: "--font-sono" });
const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-space-mono" });

export const metadata: Metadata = {
  title: { default: "KEYSMASH", template: "%s | KEYSMASH" },
  description: "A loud, offline-first typing test built for flow.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const fontVariables = [archivo.variable, bowlby.variable, fredoka.variable, sono.variable, spaceMono.variable].join(" ");

  return (
    <html
      lang="en"
      className={fontVariables}
      data-theme="brutal"
      data-variant="0"
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
