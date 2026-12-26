import type { CSSProperties } from "react";

/** 見ている行や列の空き地。地の色より明るくして、光の届いた所だと分かるようにする。 */
const LAMP = "#e4f3eb";
/** 見ている行や列の、隠れたビルのマス。地の色より暗くして、陰だと分かるようにする。 */
const HIDDEN_LOT = "#83ab99";

export const cityColors = {
  /** ビルの壁と屋上は、隣り合う高さを背丈だけに頼らず見分けられるよう、高さごとに濃さを変えるので、共通の色とは別に決める。 */
  "low-wall": "#4f9079",
  "tall-wall": "#22684f",
  "low-roof": "#dcefe6",
  "tall-roof": "#c9e4d7",
  "roof-ink": "#123528",
  window: "rgb(8 40 28 / 0.45)",
  /** 見えるビルと完成した街の窓。明かりがともって見えるよう、普段の窓とは逆に壁より明るくする。 */
  "lit-window": "var(--play-touch)",
  lamp: LAMP,
  /** メモの字は小さいので、`play-memo` より濃くして、選んだマスや明るい行の上でも読めるようにする。 */
  memo: "color-mix(in oklab, var(--play-own-color) 66%, black)",
  "matched-ink": "var(--play-done)",
  "matched-sign-ink":
    "color-mix(in oklab, var(--play-touch) 72%, var(--play-own-color))",
  "visible-roof": "var(--play-touch)",
  "hidden-shade": "rgb(20 60 46 / 0.4)",
  "hidden-lot": HIDDEN_LOT,
  "duplicated-roof": "var(--play-wrong)",
  "duplicated-ink": "var(--play-touch)",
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

/** 高いビルほど濃くする。`tallness` は 0〜1。 */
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
