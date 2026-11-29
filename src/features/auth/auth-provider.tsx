"use client";

import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { localStore } from "@/data/local/local-store";
import { mergeRemoteHistory, flushSyncQueue } from "@/data/remote/sync";
import { enqueueResult, syncRequestedEvent } from "@/data/remote/sync-queue";
import { onlineFeaturesEnabled } from "@/lib/feature-flags";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";

import styles from "./auth.module.css";

interface AuthContextValue {
  enabled: boolean;
  user: User | null;
  openLogin: () => void;
  signOut: () => Promise<void>;
  importCount: number;
  importLocalResults: () => Promise<void>;
  skipImport: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function importDecisionKey(userId: string) {
  return `keysmash.import-decision:${userId}`;
}

function displayName(user: User) {
  const metadataName = user.user_metadata.full_name ?? user.user_metadata.user_name;
  return typeof metadataName === "string" && metadataName.trim()
    ? metadataName.trim()
    : user.email?.split("@")[0] ?? "typist";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [importCount, setImportCount] = useState(0);
  const [importing, setImporting] = useState(false);

  const refreshImportOffer = useCallback(async (user: User | null) => {
    if (!user || localStorage.getItem(importDecisionKey(user.id))) {
      setImportCount(0);
      return;
    }
    const results = await localStore.listResults();
    setImportCount(results.filter((result) => result.syncState !== "synced").length);
  }, []);

  useEffect(() => {
    if (!onlineFeaturesEnabled) return;
    const client = getBrowserSupabaseClient();
    if (!client) return;
    let active = true;
    void client.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      void refreshImportOffer(data.session?.user ?? null);
      if (data.session) {
        void flushSyncQueue();
        void mergeRemoteHistory().catch(() => undefined);
      }
    });
    const { data } = client.auth.onAuthStateChange(
      (_event: AuthChangeEvent, nextSession: Session | null) => {
        setSession(nextSession);
        window.setTimeout(() => {
          void refreshImportOffer(nextSession?.user ?? null);
          if (nextSession) {
            setLoginOpen(false);
            void flushSyncQueue();
            void mergeRemoteHistory().catch(() => undefined);
          }
        }, 0);
      },
    );
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [refreshImportOffer]);

  useEffect(() => {
    if (!session) return;
    const sync = () => void flushSyncQueue();
    window.addEventListener("online", sync);
    window.addEventListener(syncRequestedEvent, sync);
    const interval = window.setInterval(sync, 30_000);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener(syncRequestedEvent, sync);
      window.clearInterval(interval);
    };
  }, [session]);

  const importLocalResults = useCallback(async () => {
    const user = session?.user;
    if (!user || importing) return;
    setImporting(true);
    try {
      const results = await localStore.listResults();
      for (const result of results) await enqueueResult(result);
      await flushSyncQueue();
      await mergeRemoteHistory();
      localStorage.setItem(importDecisionKey(user.id), "imported");
      setImportCount(0);
    } finally {
      setImporting(false);
    }
  }, [importing, session]);

  const skipImport = useCallback(() => {
    if (!session?.user) return;
    localStorage.setItem(importDecisionKey(session.user.id), "skipped");
    setImportCount(0);
  }, [session]);

  const value = useMemo<AuthContextValue>(() => ({
    enabled: onlineFeaturesEnabled,
    user: session?.user ?? null,
    openLogin: () => setLoginOpen(true),
    signOut: async () => {
      await getBrowserSupabaseClient()?.auth.signOut();
      setSession(null);
    },
    importCount,
    importLocalResults,
    skipImport,
  }), [importCount, importLocalResults, session, skipImport]);

  return (
    <AuthContext.Provider value={value}>
      {children}
      {loginOpen && onlineFeaturesEnabled ? (
        <LoginDialog onClose={() => setLoginOpen(false)} />
      ) : null}
      {importing ? <div className={styles.syncToast} role="status">Syncing local results…</div> : null}
    </AuthContext.Provider>
  );
}

function LoginDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
      ));
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [onClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = getBrowserSupabaseClient();
    if (!client) return;
    setBusy(true);
    setMessage("");
    const result = mode === "login"
      ? await client.auth.signInWithPassword({ email, password })
      : await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === "signup" && !result.data.session) {
      setMessage("Check your email to confirm your account.");
    }
  }

  async function oauth(provider: "google" | "github") {
    const client = getBrowserSupabaseClient();
    if (!client) return;
    setBusy(true);
    const { error } = await client.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setBusy(false);
      setMessage(error.message);
    }
  }

  return (
    <div className={styles.backdrop} role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="login-title">
        <button className={styles.close} type="button" onClick={onClose} aria-label="Close login">×</button>
        <span className={styles.sticker}>optional!</span>
        <h2 id="login-title">Sync your smash.</h2>
        <p>Typing always works without an account. Login only syncs history and unlocks leaderboard submissions.</p>
        <div className={styles.oauthRow}>
          <button type="button" disabled={busy} onClick={() => void oauth("google")}>Google</button>
          <button type="button" disabled={busy} onClick={() => void oauth("github")}>GitHub</button>
        </div>
        <div className={styles.divider}><span>or email</span></div>
        <form onSubmit={submit}>
          <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" autoFocus required /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required /></label>
          {message ? <p className={styles.message} role="status">{message}</p> : null}
          <button className={styles.submit} type="submit" disabled={busy}>{busy ? "working…" : mode === "login" ? "login" : "create account"}</button>
        </form>
        <button className={styles.switchMode} type="button" onClick={() => setMode((current) => current === "login" ? "signup" : "login")}>
          {mode === "login" ? "Need an account? Sign up" : "Already registered? Login"}
        </button>
      </section>
    </div>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}

export { displayName };
