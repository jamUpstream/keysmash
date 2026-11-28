import type { ThemeName } from "@/components/theme/theme-config";
import type { SoundPack } from "@/features/settings/settings-config";

let audioContext: AudioContext | undefined;

function resolvedPack(pack: SoundPack, theme: ThemeName) {
  return pack === "theme" ? (theme === "brutal" ? "thock" : "bubble") : pack;
}

export function playTypingSound(pack: SoundPack, theme: ThemeName, correct: boolean) {
  try {
    audioContext ??= new AudioContext();
    const context = audioContext;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const selected = resolvedPack(pack, theme);
    const start = context.currentTime;
    const frequency = selected === "thock"
      ? correct ? 165 : 92
      : selected === "bubble"
        ? correct ? 520 : 245
        : correct ? 760 : 330;

    oscillator.type = selected === "thock" ? "square" : "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    if (selected === "bubble") {
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.55, start + 0.055);
    }
    gain.gain.setValueAtTime(selected === "thock" ? 0.035 : 0.045, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.08);
  } catch {
    // Audio is optional and may be blocked until the browser accepts user activation.
  }
}
