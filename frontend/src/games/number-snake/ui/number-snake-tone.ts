import type { CSSProperties } from "react";

export const numberSnakeTone = {
  ground: "#d3dbd6",
  tray: "#f4efe4",
  socket: "#e2dac8",
  given: "#2c4a54",
  "given-ink": "#fbf7ee",
  placed: "#fffdf8",
  "placed-ink": "#2c4a54",
  cord: "#c08a3e",
  separated: "#c8372d",
  focus: "#1d6fb8",
} as const;

export const numberSnakeToneStyle = Object.fromEntries(
  Object.entries(numberSnakeTone).map(([name, color]) => [
    `--bead-${name}`,
    color,
  ]),
) as CSSProperties;
