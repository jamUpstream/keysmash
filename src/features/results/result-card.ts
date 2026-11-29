import type { TypingResult } from "@/data/types";

type CardTheme = "brutal" | "playful";

interface CardPalette {
  accentInk: string;
  background: string;
  surface: string;
  ink: string;
  yellow: string;
  pink: string;
  blue: string;
  lime: string;
  shadow: string;
}

const cardWidth = 1200;
const cardHeight = 630;

function cssToken(styles: CSSStyleDeclaration, name: string) {
  return styles.getPropertyValue(name).trim();
}

function cardPalette(): CardPalette {
  const styles = getComputedStyle(document.documentElement);
  return {
    accentInk: cssToken(styles, "--accent-ink"),
    background: cssToken(styles, "--bg"),
    surface: cssToken(styles, "--surface"),
    ink: cssToken(styles, "--ink"),
    yellow: cssToken(styles, "--yellow"),
    pink: cssToken(styles, "--pink"),
    blue: cssToken(styles, "--blue"),
    lime: cssToken(styles, "--lime"),
    shadow: cssToken(styles, "--shadow-color"),
  };
}

function resolvedFont(token: "--font-display" | "--font-ui" | "--font-type") {
  const probe = document.createElement("span");
  probe.style.cssText = `position:fixed;visibility:hidden;font-family:var(${token})`;
  document.body.append(probe);
  const family = getComputedStyle(probe).fontFamily;
  probe.remove();
  return family;
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function panel(
  context: CanvasRenderingContext2D,
  palette: CardPalette,
  theme: CardTheme,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
) {
  const radius = theme === "brutal" ? 3 : 28;
  const shadowX = theme === "brutal" ? 10 : 0;
  const shadowY = theme === "brutal" ? 10 : 12;
  roundedRect(context, x + shadowX, y + shadowY, width, height, radius);
  context.fillStyle = palette.shadow;
  context.fill();
  roundedRect(context, x, y, width, height, radius);
  context.fillStyle = fill;
  context.fill();
  context.lineWidth = theme === "brutal" ? 5 : 4;
  context.strokeStyle = palette.ink;
  context.stroke();
}

function fittedFont(
  context: CanvasRenderingContext2D,
  value: string,
  family: string,
  maxWidth: number,
  preferredSize: number,
  minimumSize: number,
) {
  let size = preferredSize;
  context.font = `700 ${size}px ${family}`;
  while (context.measureText(value).width > maxWidth && size > minimumSize) {
    size -= 4;
    context.font = `700 ${size}px ${family}`;
  }
}

function metric(
  context: CanvasRenderingContext2D,
  displayFont: string,
  typeFont: string,
  palette: CardPalette,
  label: string,
  value: string,
  x: number,
  y: number,
) {
  context.fillStyle = palette.ink;
  context.font = `800 22px ${typeFont}`;
  context.fillText(label.toUpperCase(), x, y);
  fittedFont(context, value, displayFont, 240, 62, 42);
  context.fillText(value, x, y + 72);
}

function cardMode(result: TypingResult) {
  if (result.config.mode === "time") return `${result.config.value} SECOND TIME TEST`;
  if (result.config.mode === "words") return `${result.config.value} WORD TEST`;
  if (result.config.mode === "quote") return `${String(result.config.value).replace(/^.*-/, "")} QUOTE`;
  return "ZEN TEST";
}

export function resultCardFileName(result: TypingResult) {
  return `keysmash-${result.config.mode}-${Math.round(result.metrics.wpm)}wpm.png`;
}

export async function createResultCardFile(result: TypingResult, theme: CardTheme, siteHost: string) {
  await document.fonts.ready;
  const palette = cardPalette();
  const displayFont = resolvedFont("--font-display");
  const uiFont = resolvedFont("--font-ui");
  const typeFont = resolvedFont("--font-type");
  const canvas = document.createElement("canvas");
  canvas.width = cardWidth;
  canvas.height = cardHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable.");

  context.fillStyle = palette.background;
  context.fillRect(0, 0, cardWidth, cardHeight);

  if (theme === "brutal") {
    context.globalAlpha = 0.14;
    context.fillStyle = palette.ink;
    for (let y = 14; y < cardHeight; y += 22) {
      for (let x = 14; x < cardWidth; x += 22) context.fillRect(x, y, 2, 2);
    }
    context.globalAlpha = 1;
  } else {
    const accents = [palette.pink, palette.blue, palette.yellow, palette.lime];
    const circles = [
      [-25, -20, 310],
      [1070, 20, 340],
      [1090, 600, 360],
      [20, 640, 330],
    ] as const;
    context.globalAlpha = 0.24;
    circles.forEach(([x, y, radius], index) => {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = accents[index];
      context.fill();
    });
    context.globalAlpha = 1;
  }

  panel(context, palette, theme, 52, 44, 84, 84, palette.yellow);
  context.fillStyle = palette.accentInk;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `800 48px ${displayFont}`;
  context.fillText("K", 94, 88);

  context.textAlign = "left";
  context.fillStyle = palette.ink;
  context.font = `800 47px ${displayFont}`;
  context.fillText("KEY", 158, 88);
  const keyWidth = context.measureText("KEY").width;
  const smashX = 168 + keyWidth;
  panel(context, palette, theme, smashX, 52, 204, 68, palette.pink);
  context.fillStyle = palette.accentInk;
  context.font = `800 39px ${displayFont}`;
  context.fillText("SMASH", smashX + 17, 88);

  context.textAlign = "right";
  context.fillStyle = palette.ink;
  context.font = `800 22px ${uiFont}`;
  context.fillText(cardMode(result), 1142, 78);
  context.font = `700 16px ${typeFont}`;
  context.fillText("TYPE FAST. LOOK GOOD.", 1142, 107);
  context.textAlign = "left";

  panel(context, palette, theme, 52, 164, 450, 326, theme === "brutal" ? palette.yellow : palette.surface);
  context.fillStyle = theme === "brutal" ? palette.accentInk : palette.ink;
  context.font = `800 25px ${typeFont}`;
  context.fillText("WORDS PER MINUTE", 88, 210);
  const wpm = String(Math.round(result.metrics.wpm));
  fittedFont(context, wpm, displayFont, 390, 190, 92);
  context.fillText(wpm, 78, 381);

  if (result.isPersonalBest) {
    context.save();
    context.translate(390, 180);
    context.rotate(0.09);
    panel(context, palette, theme, -10, -26, 130, 58, palette.pink);
    context.fillStyle = palette.accentInk;
    context.font = `800 22px ${displayFont}`;
    context.fillText("NEW PB!", 8, 4);
    context.restore();
  }

  panel(context, palette, theme, 536, 164, 606, 326, palette.surface);
  metric(context, displayFont, typeFont, palette, "raw", String(Math.round(result.metrics.raw)), 576, 222);
  metric(context, displayFont, typeFont, palette, "accuracy", `${result.metrics.accuracy.toFixed(1)}%`, 850, 222);
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(576, 335);
  context.lineTo(1104, 335);
  context.stroke();
  metric(context, displayFont, typeFont, palette, "consistency", `${result.metrics.consistency.toFixed(1)}%`, 576, 383);
  const errorCount = result.counts.incorrect + result.counts.extra + result.counts.missed;
  metric(context, displayFont, typeFont, palette, "errors", String(errorCount), 850, 383);

  context.fillStyle = palette.blue;
  context.fillRect(52, 536, 1090, theme === "brutal" ? 6 : 8);
  context.fillStyle = palette.ink;
  context.font = `800 18px ${typeFont}`;
  context.fillText("KEYSMASH: TYPING TEST", 52, 582);
  context.textAlign = "right";
  fittedFont(context, siteHost, typeFont, 420, 18, 12);
  context.fillText(siteHost, 1142, 582);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not create the result card.")), "image/png");
  });
  return new File([blob], resultCardFileName(result), { type: "image/png" });
}

export function downloadResultCard(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
