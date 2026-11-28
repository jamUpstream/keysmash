import type { EngineCommand } from "@/core/engine";

export interface KeyboardInput {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing: boolean;
}

export function commandFromKeyboard(
  input: KeyboardInput,
  at: number,
): EngineCommand | null {
  if (input.isComposing) return null;
  if (input.key === "Tab") return { type: "restart", at };
  if (input.key === "Enter" && input.shiftKey) return { type: "finish", at };
  if (input.key === "Backspace") {
    return { type: "backspace", control: input.ctrlKey || input.metaKey, at };
  }
  if (input.key === " ") return { type: "space", at };

  const usesAltGraph = input.ctrlKey && input.altKey && !input.metaKey;
  if ((input.ctrlKey || input.metaKey || input.altKey) && !usesAltGraph) return null;
  return Array.from(input.key).length === 1
    ? { type: "character", value: input.key, at }
    : null;
}

export function commandsFromText(
  text: string,
  getTimestamp: () => number,
): EngineCommand[] {
  const commands: EngineCommand[] = [];
  for (const character of Array.from(text)) {
    if (character === " ") commands.push({ type: "space", at: getTimestamp() });
    else if (!/\s/u.test(character)) {
      commands.push({ type: "character", value: character, at: getTimestamp() });
    }
  }
  return commands;
}
