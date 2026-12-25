import type { CSSProperties } from "react";

/** 作業台のカッターマットの上に、発泡ボードの台と木のブロックで組んだ街の模型。 */
export const cityColors = {
  mat: "#afd7c5",
  "mat-line": "rgb(255 255 255 / 0.42)",
  "base-edge": "#a9a08e",
  /** 札と高さの板の、手前の縁の厚み。板の色に重ねて使う。 */
  "plate-edge-shade": "rgb(66 50 30 / 0.34)",
  street: "#e9e4d8",
  "street-line": "#ffffff",
  lot: "#fbf8ef",
  "lot-on-selected-line": "#d8e6f5",
  tree: "#7fae6d",
  "tree-shade": "#5f8f55",
  shadow: "rgb(66 50 30 / 0.24)",
  "low-wall": "#e6b981",
  "tall-wall": "#8a5530",
  "low-roof": "#fae6c2",
  "tall-roof": "#e2bd8d",
  "roof-ink": "#33200f",
  window: "rgb(51 32 15 / 0.5)",
  lamp: "#ffd457",
  "visible-roof": "#fff3c2",
  "visible-wall": "#f0ab30",
  "visible-side-wall": "#a9690c",
  "lit-window": "#fff3b8",
  "completed-roof": "#ffd457",
  "hidden-shade": "rgb(38 48 74 / 0.46)",
  "hidden-ink": "#ffffff",
  "hidden-lot": "#bfc7d6",
  "duplicated-roof": "#d2302c",
  "duplicated-ink": "#ffffff",
  selection: "#1668d4",
  sign: "#ffffff",
  "sign-ink": "#33200f",
  "viewed-sign": "#ffcf3d",
  "matched-ink": "#7d6420",
  "unmatched-sign": "#d2302c",
  "unmatched-ink": "#ffffff",
  memo: "#4c5563",
} as const;

export const cityColorStyle = Object.fromEntries(
  Object.entries(cityColors).map(([name, color]) => [`--city-${name}`, color]),
) as CSSProperties;

function readChannel(color: string, channel: number): number {
  const start = 1 + channel * 2;
  return Number.parseInt(color.slice(start, start + 2), 16);
}

function mixColors(from: string, to: string, ratio: number): string {
  const channels = [0, 1, 2].map((channel) => {
    const start = readChannel(from, channel);
    const mixed = start + (readChannel(to, channel) - start) * ratio;
    return Math.round(mixed).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

const SIDE_WALL_DARKNESS = 0.3;

export type BuildingColors = { wall: string; sideWall: string; roof: string };

function darken(color: string): string {
  return mixColors(color, "#000000", SIDE_WALL_DARKNESS);
}

/** 隣り合う高さを背丈だけに頼らず見分けられるよう、高いビルほど濃い木にする。`tallness` は 0〜1。 */
export function getBuildingColors(tallness: number): BuildingColors {
  const wall = mixColors(
    cityColors["low-wall"],
    cityColors["tall-wall"],
    tallness,
  );
  return {
    wall,
    sideWall: darken(wall),
    roof: mixColors(cityColors["low-roof"], cityColors["tall-roof"], tallness),
  };
}
