export const themeCatalog = {
  brutal: ["Cream", "Mint", "Grape", "Concrete", "Night"],
  playful: ["Sunny", "Bubblegum", "Sky", "Matcha", "Dusk"],
} as const;

export type ThemeName = keyof typeof themeCatalog;

export interface Appearance {
  theme: ThemeName;
  variant: number;
}

export const defaultAppearance: Appearance = {
  theme: "brutal",
  variant: 0,
};

export const appearanceStorageKey = "keysmash.appearance";

export function isThemeName(value: unknown): value is ThemeName {
  return value === "brutal" || value === "playful";
}

export function normalizeAppearance(value: unknown): Appearance {
  if (!value || typeof value !== "object") return defaultAppearance;

  const candidate = value as { theme?: unknown; variant?: unknown };
  if (!isThemeName(candidate.theme)) return defaultAppearance;

  const maxVariant = themeCatalog[candidate.theme].length - 1;
  const variant =
    typeof candidate.variant === "number" && Number.isInteger(candidate.variant)
      ? Math.min(Math.max(candidate.variant, 0), maxVariant)
      : 0;

  return { theme: candidate.theme, variant };
}
