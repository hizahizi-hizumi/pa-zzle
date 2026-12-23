import type { CSSProperties } from "react";

/** 台の上に組んだ模型の街の色。`evening-` は、全部建った街の窓に明かりがともる姿。 */
export const cityColors = {
  ground: "#d6e4e8",
  street: "#8d9aa0",
  lot: "#c9d8bd",
  "lot-aligned": "#e2ecd2",
  "evening-street": "#2b3a55",
  "evening-lot": "#3b4d6b",
  roof: "#f6f4ec",
  "roof-edge": "#b9beb8",
  "roof-ink": "#17324a",
  "duplicated-roof": "#d5322d",
  "duplicated-ink": "#ffffff",
  window: "#1d4655",
  "lit-window": "#ffd34d",
  "lit-roof": "#ffe48a",
  selection: "#e8590c",
  sign: "#ffffff",
  "sign-ink": "#17324a",
  "viewed-sign": "#ffd34d",
  "matched-ink": "#8a7430",
  "unmatched-sign": "#d5322d",
  "unmatched-ink": "#ffffff",
  memo: "#2f5d3a",
} as const;

export const cityColorStyle = Object.fromEntries(
  Object.entries(cityColors).map(([name, color]) => [`--city-${name}`, color]),
) as CSSProperties;

type Rgb = readonly [red: number, green: number, blue: number];

const lowestWall: Rgb = [134, 183, 186];
const tallestWall: Rgb = [38, 96, 114];

/** 隣り合う高さを背丈だけに頼らず見分けられるよう、高いビルほど壁を濃くする。 */
export function getWallColor(size: number, height: number): string {
  const ratio = size === 1 ? 1 : (height - 1) / (size - 1);
  const channels = lowestWall.map((low, channel) =>
    Math.round(low + ((tallestWall[channel] ?? low) - low) * ratio),
  );
  return `rgb(${channels.join(" ")})`;
}
