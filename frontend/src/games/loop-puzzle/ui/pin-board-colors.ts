import type { CSSProperties } from "react";

const pinBoardColors = {
  ground: "#e9e2d4",
  board: "#4b382b",
  pin: "#d8c4a4",
  string: "#ffc44d",
  chalk: "rgb(255 255 255 / 0.62)",
  clue: "#fbf3e4",
  violation: "#ff8a75",
  cloth: "#2f8a7d",
} as const;

export const pinBoardColorStyle = Object.fromEntries(
  Object.entries(pinBoardColors).map(([name, color]) => [
    `--pin-board-${name}`,
    color,
  ]),
) as CSSProperties;
