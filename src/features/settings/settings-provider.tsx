"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  defaultSettings,
  normalizeSettings,
  settingsStorageKey,
  type AppSettings,
} from "./settings-config";

interface SettingsContextValue {
  settings: AppSettings;
  setSetting: <Key extends keyof AppSettings>(key: Key, value: AppSettings[Key]) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function readStoredSettings() {
  try {
    const value = localStorage.getItem(settingsStorageKey);
    return value ? normalizeSettings(JSON.parse(value)) : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(defaultSettings);
  const hasReadStorage = useRef(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      hasReadStorage.current = true;
      setSettings(readStoredSettings());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.typingFont = settings.typingFont;
    root.dataset.reducedMotion = String(settings.reducedMotion);
    root.style.setProperty("--typing-size", `${settings.fontSize}px`);
    if (hasReadStorage.current) {
      localStorage.setItem(settingsStorageKey, JSON.stringify(settings));
    }
  }, [settings]);

  const setSetting = useCallback(
    <Key extends keyof AppSettings>(key: Key, value: AppSettings[Key]) => {
      setSettings((current) => normalizeSettings({ ...current, [key]: value }));
    },
    [],
  );

  const resetSettings = useCallback(() => setSettings(defaultSettings), []);
  const value = useMemo(
    () => ({ settings, setSetting, resetSettings }),
    [resetSettings, setSetting, settings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used within SettingsProvider");
  return context;
}
