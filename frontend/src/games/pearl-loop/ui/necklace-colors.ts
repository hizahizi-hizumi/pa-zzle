import type { CSSProperties } from "react";

export const necklaceColors = {
  ground: "#d9c9b4",
  cloth: "#fbf6ec",
  weave: "#e4d9c6",
  thread: "#2f5d7c",
  cross: "#8a7a66",
  "white-pearl": "#fffdf8",
  "white-pearl-shade": "#cfc4b6",
  "white-pearl-rim": "#85776a",
  "black-pearl": "#5c6270",
  "black-pearl-shade": "#14161c",
  satisfied: "#a06f12",
  violation: "#d3222f",
} as const;

export type NecklaceColorName = keyof typeof necklaceColors;

export const necklaceColorStyle = Object.fromEntries(
  Object.entries(necklaceColors).map(([name, color]) => [
    `--necklace-${name}`,
    color,
  ]),
) as CSSProperties;
