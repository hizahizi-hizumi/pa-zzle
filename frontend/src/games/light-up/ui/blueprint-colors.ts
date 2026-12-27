import type { CSSProperties } from "react";

export const blueprintColors = {
  "covered-floor": "color-mix(in oklab, white 70%, var(--play-ground-color))",
  "completed-floor": "#ffffff",
  sight: "rgb(255 255 255 / 0.85)",
  "wall-rule": "color-mix(in oklab, var(--play-touch) 40%, var(--play-fixed))",
  "exact-clue": "color-mix(in oklab, var(--play-touch) 45%, var(--play-fixed))",
  press: "color-mix(in oklab, var(--play-line-color) 18%, transparent)",
} as const;

export const blueprintColorStyle = Object.fromEntries(
  Object.entries(blueprintColors).map(([name, color]) => [
    `--blueprint-${name}`,
    color,
  ]),
) as CSSProperties;
