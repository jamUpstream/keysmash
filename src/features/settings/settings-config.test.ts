import { describe, expect, it } from "vitest";

import { defaultSettings, normalizeSettings } from "./settings-config";

describe("settings normalization", () => {
  it("uses stable defaults for invalid persisted data", () => {
    expect(normalizeSettings(null)).toEqual(defaultSettings);
    expect(normalizeSettings({ caretStyle: "beam", wordList: "remote" })).toMatchObject({
      caretStyle: "block",
      wordList: "english-200",
    });
  });

  it("keeps supported choices and clamps the font size", () => {
    expect(
      normalizeSettings({
        caretStyle: "underline",
        fontSize: 90,
        typingFont: "plex",
        sound: true,
        soundPack: "click",
      }),
    ).toMatchObject({
      caretStyle: "underline",
      fontSize: 44,
      typingFont: "plex",
      sound: true,
      soundPack: "click",
    });
  });
});
