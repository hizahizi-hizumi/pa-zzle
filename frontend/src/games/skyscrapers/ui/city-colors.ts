import type { CSSProperties } from "react";

const LAMP = "#ffe79a";
const HIDDEN_LOT = "#bfc7d6";

export const cityColors = {
  street: "#e2dccd",
  "street-line": "#ffffff",
  lot: "#fdfbf4",
  tree: "#7fae6d",
  "tree-shade": "#5f8f55",
  shadow: "rgb(66 50 30 / 0.24)",
  "low-wall": "#e6b981",
  "tall-wall": "#8a5530",
  "low-roof": "#fae6c2",
  "tall-roof": "#e2bd8d",
  "roof-ink": "#33200f",
  window: "rgb(51 32 15 / 0.5)",
  lamp: LAMP,
  /** メモの字は小さいので、`play-memo` より濃くして、選んだマスや光の上でも読めるようにする。 */
  memo: "color-mix(in oklab, var(--play-own-color) 80%, black)",
  "selected-outline": "color-mix(in oklab, var(--play-own-color) 80%, black)",
  /** `play-related` は、このゲームの空き地や道の色と見分けにくいので、濃くする。 */
  "related-lot":
    "color-mix(in oklab, var(--play-board) 86%, var(--play-own-color))",
  "selected-lamp": `color-mix(in oklab, ${LAMP} 72%, var(--play-own-color))`,
  "selected-hidden-lot": `color-mix(in oklab, ${HIDDEN_LOT} 88%, var(--play-own-color))`,
  /** 合った数字は地に直に置くので、`play-done` では薄すぎて読めない。 */
  "matched-ink": "color-mix(in oklab, transparent 15%, var(--play-line-color))",
  "matched-sign-ink":
    "color-mix(in oklab, var(--play-touch) 72%, var(--play-own-color))",
  "visible-roof": "#fff3c2",
  "visible-wall": "#f0ab30",
  "visible-side-wall": "#a9690c",
  "lit-window": "#fff3b8",
  "completed-roof": "#ffd457",
  "hidden-shade": "rgb(38 48 74 / 0.46)",
  "hidden-ink": "#ffffff",
  "hidden-lot": HIDDEN_LOT,
  "duplicated-roof": "#d2302c",
  "duplicated-ink": "#ffffff",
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
