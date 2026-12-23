import type { CSSProperties } from "react";

export const workshopColors = {
  ground: "#ded7cb",
  mold: "rgb(66 56 44 / 0.12)",
  iron: "#454c55",
  "iron-hover": "#525a64",
  "iron-ink": "#f6f3ec",
  "iron-expression": "#d3d7dc",
  tool: "#faf7f1",
  "tool-hover": "#ffffff",
  "tool-ink": "#373d45",
  heat: "#d9481c",
  gold: "#eebd3f",
  "gold-ink": "#4a3100",
} as const;

export const workshopColorStyle = Object.fromEntries(
  Object.entries(workshopColors).map(([name, color]) => [
    `--workshop-${name}`,
    color,
  ]),
) as CSSProperties;
