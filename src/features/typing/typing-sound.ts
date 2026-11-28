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

    if (selected === "thock") {
      const attack = context.createOscillator();
      const attackGain = context.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(correct ? 185 : 130, start);
      oscillator.frequency.exponentialRampToValueAtTime(correct ? 68 : 52, start + 0.075);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

      attack.type = "triangle";
      attack.frequency.setValueAtTime(correct ? 520 : 310, start);
      attack.frequency.exponentialRampToValueAtTime(correct ? 110 : 85, start + 0.022);
      attackGain.gain.setValueAtTime(0.08, start);
      attackGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.03);

      oscillator.connect(gain).connect(context.destination);
      attack.connect(attackGain).connect(context.destination);
      oscillator.start(start);
      attack.start(start);
      attack.stop(start + 0.035);
      oscillator.stop(start + 0.12);
      return;
    }

    const frequency = selected === "bubble"
      ? correct ? 520 : 245
      : correct ? 760 : 330;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    if (selected === "bubble") {
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.55, start + 0.055);
    }
    gain.gain.setValueAtTime(selected === "bubble" ? 0.11 : 0.09, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.08);
  } catch {
    // Audio is optional and may be blocked until the browser accepts user activation.
  }
}
