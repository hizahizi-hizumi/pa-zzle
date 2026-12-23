import type { CSSProperties } from "react";

export const campColors = {
  meadow: "#dde8c4",
  soil: "#f4ebd6",
  "soil-line": "#d2c4a0",
  frame: "#7d6a45",
  number: "#43371f",
  "grass-soil": "#c5dc98",
  "grass-blade": "#5b8f3c",
  "tree-soil": "#e2e6c3",
  canopy: "#2c7443",
  "canopy-light": "#4b975b",
  trunk: "#76502f",
  tent: "#f0822a",
  "tent-shade": "#c85c14",
  "tent-door": "#6a300f",
  lantern: "#ffe07a",
  violated: "#d8262f",
  "violated-shade": "#a3151d",
  press: "rgb(67 55 31 / 0.14)",
  dusk: "rgb(30 44 84 / 0.62)",
  pair: "#fff2c2",
} as const;

export type CampColorName = keyof typeof campColors;

export const campColorStyle = Object.fromEntries(
  Object.entries(campColors).map(([name, color]) => [`--camp-${name}`, color]),
) as CSSProperties;
