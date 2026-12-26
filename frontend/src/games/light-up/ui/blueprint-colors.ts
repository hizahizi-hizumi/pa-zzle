import type { CSSProperties } from "react";

export const blueprintColors = {
  "blind-floor": "#7090c6",
  "covered-floor": "#e0ecfc",
  "completed-floor": "#ffffff",
  sight: "rgb(255 255 255 / 0.85)",
  "wall-line": "#ffffff",
  "completed-wall-line": "var(--play-own-color)",
  "mark-blind": "#ffffff",
  "mark-covered": "#3f63a5",
  press: "rgb(255 255 255 / 0.2)",
  "press-covered": "rgb(20 60 124 / 0.18)",
} as const;

export const blueprintColorStyle = Object.fromEntries(
  Object.entries(blueprintColors).map(([name, color]) => [
    `--blueprint-${name}`,
    color,
  ]),
) as CSSProperties;
