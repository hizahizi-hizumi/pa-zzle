import type { CSSProperties } from "react";

export const blueprintColors = {
  desk: "#e8d9bd",
  ruler: "#d3b988",
  "ruler-scale": "#8f7647",
  pencil: "#5f7893",
  "pencil-wood": "#f3e6cd",
  "pencil-eraser": "#a9b8c8",
  frame: "#123f7c",
  "blind-floor": "#1f5ca8",
  "covered-floor": "#b4d9f6",
  "completed-floor": "#cde7fb",
  sight: "rgb(255 255 255 / 0.26)",
  "blind-grid": "rgb(255 255 255 / 0.22)",
  "covered-grid": "rgb(15 47 95 / 0.16)",
  wall: "#0f2f5f",
  "wall-seam": "rgb(190 220 255 / 0.4)",
  line: "#f2f8ff",
  camera: "#0f2f5f",
  lens: "#8fd0ff",
  "online-lamp": "#4fdb93",
  "mark-blind": "#bcdcff",
  "mark-covered": "#1f5ca8",
  press: "rgb(255 255 255 / 0.2)",
  "press-covered": "rgb(15 47 95 / 0.18)",
  "violated-camera": "#e5383b",
  "violated-clue": "#ff8078",
} as const;

export type BlueprintColorName = keyof typeof blueprintColors;

export const blueprintColorStyle = Object.fromEntries(
  Object.entries(blueprintColors).map(([name, color]) => [
    `--blueprint-${name}`,
    color,
  ]),
) as CSSProperties;
