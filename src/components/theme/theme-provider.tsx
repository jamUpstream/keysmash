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
  appearanceStorageKey,
  defaultAppearance,
  normalizeAppearance,
  themeCatalog,
  type Appearance,
  type ThemeName,
} from "./theme-config";

interface ThemeContextValue extends Appearance {
  setTheme: (theme: ThemeName) => void;
  setVariant: (variant: number) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredAppearance(): Appearance {
  try {
    const stored = window.localStorage.getItem(appearanceStorageKey);
    return stored ? normalizeAppearance(JSON.parse(stored)) : defaultAppearance;
  } catch {
    return defaultAppearance;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearance] = useState<Appearance>(defaultAppearance);
  const hasReadStorage = useRef(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      hasReadStorage.current = true;
      setAppearance(readStoredAppearance());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = appearance.theme;
    root.dataset.variant = String(appearance.variant);
    if (hasReadStorage.current) {
      window.localStorage.setItem(
        appearanceStorageKey,
        JSON.stringify(appearance),
      );
    }
  }, [appearance]);

  const setTheme = useCallback((theme: ThemeName) => {
    setAppearance({ theme, variant: 0 });
  }, []);

  const setVariant = useCallback((variant: number) => {
    setAppearance((current) =>
      normalizeAppearance({ theme: current.theme, variant }),
    );
  }, []);

  const value = useMemo(
    () => ({ ...appearance, setTheme, setVariant }),
    [appearance, setTheme, setVariant],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}

export function getVariantNames(theme: ThemeName) {
  return themeCatalog[theme];
}
