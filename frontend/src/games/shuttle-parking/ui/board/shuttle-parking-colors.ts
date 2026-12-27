import type { PlayGlyph } from "@/components/play-glyphs";
import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";

export const V: string =
  (globalThis as { __v?: { p?: string } }).__v?.p ?? "6";

type ShuttleParkingColorPaint = {
  /** 列に並ぶ人と、車の窓・席。 */
  color: string;
  /** 人の体と席の形。 */
  glyph: PlayGlyph;
};

export const shuttleParkingColorPaints = {
  a: { color: "oklch(0.58 0.15 33)", glyph: "circle" },
  b: { color: "oklch(0.52 0.12 250)", glyph: "triangle" },
  c: { color: "oklch(0.64 0.13 75)", glyph: "square" },
  d: { color: "oklch(0.5 0.13 315)", glyph: "diamond" },
  e: { color: "oklch(0.58 0.11 160)", glyph: "cross" },
  f: { color: "oklch(0.64 0.16 355)", glyph: "down" },
} as const satisfies Record<ShuttleParkingColor, ShuttleParkingColorPaint>;

export const shuttleParkingColorNames = {
  a: "赤",
  b: "青",
  c: "黄",
  d: "紫",
  e: "緑",
  f: "桃",
} as const satisfies Record<ShuttleParkingColor, string>;
