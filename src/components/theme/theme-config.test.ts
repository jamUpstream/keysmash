import { describe, expect, it } from "vitest";

import {
  defaultAppearance,
  normalizeAppearance,
  themeCatalog,
} from "./theme-config";

describe("theme configuration", () => {
  it("ships five variants for both themes", () => {
    expect(themeCatalog.brutal).toHaveLength(5);
    expect(themeCatalog.playful).toHaveLength(5);
  });

  it("uses neo-brutalism as the default", () => {
    expect(defaultAppearance).toEqual({ theme: "brutal", variant: 0 });
  });

  it("normalizes stored appearance values", () => {
    expect(normalizeAppearance({ theme: "playful", variant: 99 })).toEqual({
      theme: "playful",
      variant: 4,
    });
    expect(normalizeAppearance({ theme: "unknown", variant: 2 })).toEqual(
      defaultAppearance,
    );
  });
});
