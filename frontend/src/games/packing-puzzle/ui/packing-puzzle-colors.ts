import type { CSSProperties } from "react";

export const packingPuzzleColors = {
  ground: "#f3efe9",
  tin: "#2f7f86",
  "tin-paper": "#fdf8ee",
  "tin-paper-crease": "#e4d9c5",
  biscuit: "#e9b567",
  "biscuit-edge": "#a8692a",
  "biscuit-hole": "#b87b38",
} as const;

export const packingPuzzleColorStyle = Object.fromEntries(
  Object.entries(packingPuzzleColors).map(([name, color]) => [
    `--packing-${name}`,
    color,
  ]),
) as CSSProperties;
