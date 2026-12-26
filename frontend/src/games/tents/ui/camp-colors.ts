import type { CSSProperties } from "react";

export const campColors = {
  meadow: "#bccf9a",
  "meadow-line": "rgb(62 96 36 / 0.26)",
  "grass-blade": "#4e8434",
  soil: "#f8ecd0",
  "soil-line": "rgb(125 98 52 / 0.32)",
  frame: "#6f8a42",
  number: "#38381a",
  "sun-shadow": "rgb(58 66 22 / 0.24)",
  canopy: "#1f6540",
  "canopy-light": "#3b8c52",
  trunk: "#76502f",
  tent: "#f58a2c",
  "tent-shade": "#c85c14",
  "tent-door": "#6a300f",
  violated: "#d4222b",
  "violated-shade": "#a3151d",
  press: "rgb(67 55 31 / 0.17)",
  evening: "#ecdab8",
  "evening-light": "#e8873a",
  nightfall: "#5c4a6a",
  twilight: "#c9d1e8",
  night: "#25398f",
  glow: "#ffb548",
  "lit-tent": "#ffb640",
  "lit-tent-shade": "#f28a26",
  lamp: "#fff0b0",
  rope: "#d9c79a",
} as const;

/** 灯りがそろった後の、盤面に重ねる夜の濃さ。 */
export const FINAL_NIGHT_OPACITY = 0.66;

export const campColorStyle = Object.fromEntries(
  Object.entries(campColors).map(([name, color]) => [`--camp-${name}`, color]),
) as CSSProperties;
