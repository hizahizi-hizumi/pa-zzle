import type { CSSProperties } from "react";

export const floorPlanColors = {
  ground: "#c9d6e2",
  paper: "#f6f3ea",
  blueprint: "#25527f",
  "blueprint-fine-line": "#31608d",
  "blueprint-line": "#86b0d6",
  "blueprint-clue": "#f1f8ff",
  wall: "#22303f",
  door: "#cf9354",
  window: "#8fd3f0",
  "window-lit": "#ffd873",
  light: "#ffcf6b",
  dusk: "#14253a",
  "clue-plate": "#fffdf6",
  "room-clue": "#1d2a38",
  "violated-face": "#c93226",
  "violated-hatch": "#a5261b",
  "violated-line": "#ffd9d3",
  "violated-clue": "#ffffff",
  "draft-line": "#ffffff",
  "draft-edge": "#12304f",
  "count-tag": "#ffffff",
  "count-text": "#12304f",
} as const;

export type FloorPlanColorName = keyof typeof floorPlanColors;

export type FloorColors = { face: string; pattern: string };

/** 並びは部屋の種類（`roomKind`）の順。赤は決まりに反した四角にだけ使う。 */
export const floorColors: readonly FloorColors[] = [
  { face: "#e3b375", pattern: "#c99554" },
  { face: "#aed6e8", pattern: "#dff0f6" },
  { face: "#cfbfe6", pattern: "#b5a2d6" },
  { face: "#cdd694", pattern: "#b9c479" },
  { face: "#efe9dd", pattern: "#dcd2be" },
  { face: "#98d0c2", pattern: "#7dbdad" },
];

export const floorPlanColorStyle = Object.fromEntries(
  Object.entries(floorPlanColors).map(([name, color]) => [
    `--floor-plan-${name}`,
    color,
  ]),
) as CSSProperties;
