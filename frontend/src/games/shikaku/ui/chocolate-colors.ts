import type { CSSProperties } from "react";

export const chocolateColors = {
  ground: "#dfe9e2",
  block: "#5b3423",
  groove: "#3a2014",
  clue: "#fbeedb",
  foil: "#e9c46a",
  "foil-clue": "#2b1a10",
  violated: "#d8402f",
  "violated-clue": "#ffffff",
  draft: "#f3e3cf",
} as const;

export const chocolateColorStyle = Object.fromEntries(
  Object.entries(chocolateColors).map(([name, color]) => [
    `--chocolate-${name}`,
    color,
  ]),
) as CSSProperties;
