/**
 * Pixel-Accurate Google SERP Width Meter (Rank Math PRO / Yoast Premium parity).
 * Uses proportional Arial glyph widths (20px desktop title, 14px desktop description)
 * so narrow glyphs ("i", "l") and wide glyphs ("W", "M") are measured accurately.
 * Zero external dependencies, sub-millisecond on Cloudflare Workers.
 */

export const SERP_TITLE_MAX_PX = 580;
export const SERP_TITLE_MIN_PX = 240;
export const SERP_DESC_DESKTOP_MAX_PX = 920;
export const SERP_DESC_MOBILE_MAX_PX = 680;
export const SERP_DESC_MIN_PX = 380;

// Approximate relative glyph widths at 16px Arial (scaled per target font size)
const CHAR_WIDTH_16: Record<string, number> = {
  " ": 4.4,
  "!": 4.4,
  '"': 5.7,
  "#": 8.9,
  $: 8.9,
  "%": 14.2,
  "&": 10.7,
  "'": 3.1,
  "(": 5.3,
  ")": 5.3,
  "*": 6.2,
  "+": 9.3,
  ",": 4.4,
  "-": 5.3,
  ".": 4.4,
  "/": 4.4,
  ":": 4.4,
  ";": 4.4,
  "<": 9.3,
  "=": 9.3,
  ">": 9.3,
  "?": 8.9,
  "@": 16.2,
  "[": 4.4,
  "\\": 4.4,
  "]": 4.4,
  "|": 4.2,
  "–": 8.9,
  "—": 16.0,
  i: 3.6,
  j: 3.6,
  l: 3.6,
  t: 4.4,
  f: 4.4,
  r: 5.3,
  I: 4.4,
  J: 8.0,
  m: 13.3,
  w: 11.6,
  M: 13.3,
  W: 15.1,
  G: 12.4,
  O: 12.4,
  Q: 12.4,
  D: 11.6,
  H: 11.6,
  N: 11.6,
  R: 11.6,
  U: 11.6,
  A: 10.7,
  B: 10.7,
  C: 11.6,
  E: 10.7,
  F: 9.8,
  K: 10.7,
  L: 8.9,
  P: 10.7,
  S: 10.7,
  T: 9.8,
  V: 10.7,
  X: 10.7,
  Y: 10.7,
  Z: 9.8,
};

function charWidthAt(ch: string, fontSizePx: number): number {
  const base =
    CHAR_WIDTH_16[ch] ??
    (ch >= "0" && ch <= "9"
      ? 8.9
      : ch >= "a" && ch <= "z"
        ? 8.4
        : ch >= "A" && ch <= "Z"
          ? 10.7
          : ch.charCodeAt(0) > 0x2e7f
            ? 16.0 // CJK / wide glyphs
            : 8.9);
  return (base * fontSizePx) / 16;
}

export function measureTextPx(text: string, fontSizePx: number): number {
  let total = 0;
  for (const ch of text) {
    total += charWidthAt(ch, fontSizePx);
  }
  return Math.round(total);
}

/** Measure Google desktop SERP title pixel width (Arial 20px). */
export function measureSerpTitlePx(title: string): number {
  return measureTextPx(title.trim().replace(/\s+/g, " "), 20);
}

/** Measure Google desktop SERP meta description pixel width (Arial 14px). */
export function measureSerpDescriptionPx(description: string): number {
  return measureTextPx(description.trim().replace(/\s+/g, " "), 14);
}

export interface SerpPixelEvaluation {
  titlePx: number;
  titleStatus: "too_short" | "optimal" | "truncated";
  descriptionPx: number;
  descriptionStatus: "too_short" | "optimal" | "truncated_mobile" | "truncated";
}

export function evaluateSerpPixelFit(
  title: string,
  description: string,
): SerpPixelEvaluation {
  const titlePx = measureSerpTitlePx(title);
  const titleStatus =
    titlePx < SERP_TITLE_MIN_PX
      ? "too_short"
      : titlePx > SERP_TITLE_MAX_PX
        ? "truncated"
        : "optimal";

  const descriptionPx = measureSerpDescriptionPx(description);
  const descriptionStatus =
    descriptionPx < SERP_DESC_MIN_PX
      ? "too_short"
      : descriptionPx > SERP_DESC_DESKTOP_MAX_PX
        ? "truncated"
        : descriptionPx > SERP_DESC_MOBILE_MAX_PX
          ? "truncated_mobile"
          : "optimal";

  return { titlePx, titleStatus, descriptionPx, descriptionStatus };
}

/** Truncate text cleanly at word boundaries to fit within a pixel budget. */
export function truncateToPixelWidth(
  text: string,
  maxPx: number,
  fontSizePx = 20,
): string {
  const normalized = text.trim().replace(/\s+/g, " ");
  if (measureTextPx(normalized, fontSizePx) <= maxPx) return normalized;
  const ellipsisPx = measureTextPx("...", fontSizePx);
  const budget = Math.max(0, maxPx - ellipsisPx);
  let width = 0;
  let cut = 0;
  for (let i = 0; i < normalized.length; i++) {
    const w = charWidthAt(normalized[i], fontSizePx);
    if (width + w > budget) break;
    width += w;
    cut = i + 1;
  }
  const slice = normalized.slice(0, cut).trimEnd();
  const lastSpace = slice.lastIndexOf(" ");
  const clean = lastSpace > slice.length * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${clean}...`;
}
