import type { CSSProperties } from "react";

export const blueprintColors = {
  "blind-floor":
    "color-mix(in oklab, var(--play-ground-color) 50%, var(--play-own-color))",
  "covered-floor": "color-mix(in oklab, white 70%, var(--play-ground-color))",
  "completed-floor": "#ffffff",
  sight: "rgb(255 255 255 / 0.85)",
  "wall-line": "#ffffff",
  "completed-wall-line": "var(--play-own-color)",
  "mark-blind": "#ffffff",
  "mark-covered": "var(--play-mark)",
  press: "rgb(255 255 255 / 0.2)",
  "press-covered":
    "color-mix(in oklab, var(--play-line-color) 18%, transparent)",
} as const;

export const blueprintColorStyle = Object.fromEntries(
  Object.entries(blueprintColors).map(([name, color]) => [
    `--blueprint-${name}`,
    color,
  ]),
) as CSSProperties;
