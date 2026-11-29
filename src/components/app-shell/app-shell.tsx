"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { CommandPalette } from "@/components/command-palette/command-palette";
import { useTheme } from "@/components/theme/theme-provider";
import { displayName, useAuth } from "@/features/auth/auth-provider";

import styles from "./app-shell.module.css";

const navItems = [
  { href: "/", label: "Test" },
  { href: "/stats", label: "Stats" },
  { href: "/settings", label: "Settings" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const sharedView = pathname.startsWith("/share/");
  const { theme, setTheme } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const auth = useAuth();

  useEffect(() => {
    if (sharedView) return;
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      const commandShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
      if (event.key === "Escape" || commandShortcut) {
        if (
          event.key === "Escape" &&
          event.target instanceof Element &&
          event.target.closest("dialog[open]")
        ) {
          return;
        }
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sharedView]);

  if (sharedView) {
    return (
      <div className={`${styles.shell} ${styles.sharedShell}`}>
        <svg className={styles.doodles} aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
          <path d="M70 160c25-35 50 35 75 0s50 35 75 0" />
          <path d="M1210 140l9 24 25 1-20 15 7 25-21-14-21 14 7-25-20-15 25-1z" />
          <path d="M1260 690c25-35 50 35 75 0s50 35 75 0" />
        </svg>
        <main className={`${styles.main} ${styles.sharedMain}`}>{children}</main>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <svg className={styles.doodles} aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <path d="M70 160c25-35 50 35 75 0s50 35 75 0" />
        <path d="M1210 140l9 24 25 1-20 15 7 25-21-14-21 14 7-25-20-15 25-1z" />
        <path d="M1260 690c25-35 50 35 75 0s50 35 75 0" />
      </svg>
      <header className={styles.header}>
        <Link className={styles.logo} href="/" aria-label="KEYSMASH test" prefetch={false}>
          <span className={styles.logoKey} aria-hidden="true">K</span>
          <span className={styles.logoWord}>KEY<span>SMASH</span></span>
        </Link>
        <nav className={styles.nav} aria-label="Main navigation">
          {navItems.map((item) => (
            <Link
              prefetch={false}
              key={item.href}
              href={item.href}
              className={pathname === item.href ? styles.active : undefined}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className={styles.actions}>
          <button className={styles.commandButton} type="button" onClick={() => setPaletteOpen(true)}>
            <kbd>esc</kbd><span>Commands</span>
          </button>
          {auth.enabled ? auth.user ? (
            <button className={styles.loginButton} type="button" onClick={() => void auth.signOut()} title="Logout keeps the local copy of your results">
              {displayName(auth.user)} · logout
            </button>
          ) : (
            <button className={styles.loginButton} type="button" onClick={auth.openLogin}>Login</button>
          ) : null}
        </div>
      </header>
      {auth.user && auth.importCount > 0 ? (
        <aside className={styles.importBanner} aria-label="Import local results">
          <p><strong>{auth.importCount} local {auth.importCount === 1 ? "result" : "results"} found.</strong> Bring them into this account?</p>
          <button type="button" onClick={() => void auth.importLocalResults()}>import now</button>
          <button type="button" onClick={auth.skipImport}>skip</button>
        </aside>
      ) : null}
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <div className={styles.hazard} />
        <div className={styles.footerInner}>
          <strong>KEYSMASH</strong>
          <span>type fast. look good.</span>
          <div className={styles.themeToggle} aria-label="Theme">
            <button className={theme === "brutal" ? styles.selected : undefined} type="button" onClick={() => setTheme("brutal")}>Brutal</button>
            <button className={theme === "playful" ? styles.selected : undefined} type="button" onClick={() => setTheme("playful")}>Playful</button>
          </div>
        </div>
      </footer>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
