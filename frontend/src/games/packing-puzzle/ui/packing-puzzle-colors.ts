import type { CSSProperties } from "react";

export const packingPuzzleColors = {
  cloth: "#f2e0d9",
  "cloth-stripe": "#ecd3ca",
  tin: "#1c6166",
  "tin-lip": "#3b9092",
  "tin-print": "#ecc987",
  "tin-paper": "#fffaf0",
  "tin-paper-crease": "#eadfca",
  sheet: "#767e86",
  "sheet-lip": "#a3aab0",
  shadow: "rgb(66 40 30 / 0.24)",
  landing: "rgb(66 40 30 / 0.34)",
  blocked: "#a00016",
  "blocked-edge": "#fffaf0",
  focus: "#1b5fd0",
  dough: "#e6b06a",
  "dough-baked": "#b87432",
  "icing-shade": "#b87a3c",
  "icing-milk": "#fdf0d8",
  "icing-strawberry": "#f29ea9",
  "icing-pistachio": "#b3cd86",
  "icing-cocoa": "#70412f",
  "icing-blueberry": "#a598d3",
  "icing-lemon": "#f7d75e",
  gloss: "rgb(255 255 255 / 0.7)",
  pearl: "#d3dbe0",
  "pearl-shade": "rgb(66 40 30 / 0.45)",
  "cup-card": "#d9b98a",
  cup: "#a8434d",
  "cup-pleat": "#c9636b",
  candy: "#4f2c22",
  "candy-drizzle": "#f3d9b5",
} as const;

export const packingPuzzleColorStyle = Object.fromEntries(
  Object.entries(packingPuzzleColors).map(([name, color]) => [
    `--packing-${name}`,
    color,
  ]),
) as CSSProperties;

const icingColorNames = [
  "icing-strawberry",
  "icing-milk",
  "icing-pistachio",
  "icing-cocoa",
  "icing-lemon",
  "icing-blueberry",
] as const satisfies readonly (keyof typeof packingPuzzleColors)[];

type IcingColorName = (typeof icingColorNames)[number];

export type CookieIcing = {
  color: IcingColorName;
  /** 縁に沿って絞った線の色。`null` なら線を絞らない。 */
  piping: IcingColorName | null;
};

const pipingColorNames: Record<IcingColorName, IcingColorName> = {
  "icing-strawberry": "icing-milk",
  "icing-milk": "icing-strawberry",
  "icing-pistachio": "icing-milk",
  "icing-cocoa": "icing-milk",
  "icing-lemon": "icing-cocoa",
  "icing-blueberry": "icing-milk",
};

/** 1問の中で見た目が重ならないよう、色を使い切ってから、縁に線を絞ったものへ進む。 */
export const cookieIcings: readonly CookieIcing[] = [
  ...icingColorNames.map((color) => ({ color, piping: null })),
  ...icingColorNames.map((color) => ({
    color,
    piping: pipingColorNames[color],
  })),
];

export const plainStrawberryIcing: CookieIcing = {
  color: "icing-strawberry",
  piping: null,
};
