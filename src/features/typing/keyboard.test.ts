import { describe, expect, it } from "vitest";

import {
  commandFromKeyboard,
  commandsFromText,
  type KeyboardInput,
} from "./keyboard";

const input = (key: string, overrides: Partial<KeyboardInput> = {}): KeyboardInput => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  isComposing: false,
  ...overrides,
});

describe("keyboard command adapter", () => {
  it("maps scoring input and correction commands", () => {
    expect(commandFromKeyboard(input("a"), 10)).toEqual({
      type: "character",
      value: "a",
      at: 10,
    });
    expect(commandFromKeyboard(input(" "), 20)).toEqual({ type: "space", at: 20 });
    expect(commandFromKeyboard(input("Backspace", { ctrlKey: true }), 30)).toEqual({
      type: "backspace",
      control: true,
      at: 30,
    });
  });

  it("maps Tab to a same-target restart", () => {
    expect(commandFromKeyboard(input("Tab"), 40)).toEqual({
      type: "restart",
      at: 40,
    });
  });

  it("maps Shift+Enter to the explicit finish command", () => {
    expect(commandFromKeyboard(input("Enter", { shiftKey: true }), 45)).toEqual({
      type: "finish",
      at: 45,
    });
  });

  it("leaves app shortcuts and composition to their owners", () => {
    expect(commandFromKeyboard(input("Escape"), 10)).toBeNull();
    expect(commandFromKeyboard(input("k", { metaKey: true }), 10)).toBeNull();
    expect(commandFromKeyboard(input("Process", { isComposing: true }), 10)).toBeNull();
  });

  it("accepts printable AltGraph output", () => {
    expect(
      commandFromKeyboard(input("€", { ctrlKey: true, altKey: true }), 50),
    ).toEqual({ type: "character", value: "€", at: 50 });
  });

  it("normalizes mobile text while dropping textarea control whitespace", () => {
    expect(commandsFromText("a b\nc\t", () => 60)).toEqual([
      { type: "character", value: "a", at: 60 },
      { type: "space", at: 60 },
      { type: "character", value: "b", at: 60 },
      { type: "character", value: "c", at: 60 },
    ]);
  });
});
