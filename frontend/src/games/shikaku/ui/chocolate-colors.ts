import type { CSSProperties } from "react";

export const chocolateColors = {
  ground: "#c4e3d9",
  "liner-paper": "#fffaf0",
  tray: "#2a140b",
  "block-face": "#5f3826",
  "block-top": "#835440",
  "block-left": "#704633",
  "block-right": "#4b2a1b",
  "block-bottom": "#3d2115",
  clue: "#fff1dc",
  "violated-face": "#c93226",
  "violated-top": "#ea7063",
  "violated-left": "#db5144",
  "violated-right": "#a3261c",
  "violated-bottom": "#8a1e16",
  "violated-groove": "#a3261c",
  "violated-clue": "#ffffff",
  "wrap-clue": "#2a140b",
  "draft-line": "#ffffff",
  "draft-edge": "#2a140b",
  "count-tag": "#ffffff",
  "count-text": "#2a140b",
  "box-top": "#1c5c58",
  "box-left": "#23706a",
  "box-right": "#17504c",
  "box-bottom": "#2b827b",
  "box-lining": "#f0cf7a",
} as const;

export type ChocolateColorName = keyof typeof chocolateColors;

export type WrapColors = {
  face: string;
  sheen: string;
  top: string;
  left: string;
  right: string;
  bottom: string;
  fold: string;
};

/** 並びは包みの種類（`wrapIndex`）の順。赤は決まりに反した四角にだけ使う。 */
export const wrapColors: readonly WrapColors[] = [
  {
    face: "#f0c050",
    sheen: "#f7d680",
    top: "#fbe3a2",
    left: "#f5d077",
    right: "#d5a233",
    bottom: "#bd8b23",
    fold: "#cf9c30",
  },
  {
    face: "#8ec6ee",
    sheen: "#aed8f5",
    top: "#cfe8fa",
    left: "#aad5f3",
    right: "#69a7d4",
    bottom: "#5592c0",
    fold: "#66a3d0",
  },
  {
    face: "#c9abee",
    sheen: "#dac5f5",
    top: "#e9dcfa",
    left: "#d8c2f4",
    right: "#a787d2",
    bottom: "#9272be",
    fold: "#a484cf",
  },
  {
    face: "#b3d468",
    sheen: "#cbe390",
    top: "#dff0b5",
    left: "#c6e088",
    right: "#91b445",
    bottom: "#7d9f35",
    fold: "#8eb142",
  },
  {
    face: "#e3e7ec",
    sheen: "#f4f6f8",
    top: "#ffffff",
    left: "#f0f2f5",
    right: "#bcc3cb",
    bottom: "#a6aeb8",
    fold: "#b5bdc6",
  },
  {
    face: "#68cbbd",
    sheen: "#8fdcd1",
    top: "#b5ebe3",
    left: "#89d9cd",
    right: "#42a596",
    bottom: "#349182",
    fold: "#40a293",
  },
];

export const chocolateColorStyle = Object.fromEntries(
  Object.entries(chocolateColors).map(([name, color]) => [
    `--chocolate-${name}`,
    color,
  ]),
) as CSSProperties;
