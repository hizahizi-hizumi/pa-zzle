import type { CSSProperties } from "react";

export const packingPuzzleColors = {
  cloth: "#b5dcd6",
  "cloth-stripe": "#a9d3cc",
  tin: "#1c6166",
  "tin-lip": "#3b9092",
  "tin-print": "#ecc987",
  "tin-paper": "#fffaf0",
  "tin-paper-crease": "#eadfca",
  sheet: "#8b939a",
  "sheet-paper": "#e9dcc4",
  "sheet-trace": "#d9c6a3",
  shadow: "rgb(66 40 30 / 0.24)",
  nest: "#7d6552",
  landing: "rgb(66 40 30 / 0.55)",
  blocked: "#a00016",
  "blocked-edge": "#fffaf0",
  focus: "#1b5fd0",
  "round-cookie-card": "#dcc29a",
  "round-cookie-edge": "#9b7650",
  "round-cookie-toasted": "#b08a60",
  "round-cookie": "#c6a47b",
} as const;

export const packingPuzzleColorStyle = Object.fromEntries(
  Object.entries(packingPuzzleColors).map(([name, color]) => [
    `--packing-${name}`,
    color,
  ]),
) as CSSProperties;

export type CookieDough = {
  /** よく焼けた縁。 */
  edge: string;
  /** 縁の内側の、焼き色が薄く付いた帯。 */
  toasted: string;
  face: string;
  /** 1マスに1つ開けた焼き穴。 */
  hole: string;
  /** `core`: 真ん中に別の生地を通した。`chips`・`sesame`: 粒を混ぜた。 */
  mixIn: { type: "core" | "chips" | "sesame"; color: string } | null;
};

export const plainDough: CookieDough = {
  edge: "#ad6625",
  toasted: "#dda052",
  face: "#f3cd8b",
  hole: "#b97a35",
  mixIn: null,
};

export const cocoaDough: CookieDough = {
  edge: "#3f2217",
  toasted: "#613625",
  face: "#7d4c38",
  hole: "#432519",
  mixIn: null,
};

const strawberryDough: CookieDough = {
  edge: "#ad6625",
  toasted: "#e08f74",
  face: "#f2ada3",
  hole: "#c06a5a",
  mixIn: null,
};

const matchaDough: CookieDough = {
  edge: "#8a5f22",
  toasted: "#a29a45",
  face: "#b9c272",
  hole: "#7d7f35",
  mixIn: null,
};

const sesameDough: CookieDough = {
  edge: "#634735",
  toasted: "#937d68",
  face: "#b9a995",
  hole: "#6f5b49",
  mixIn: { type: "sesame", color: "#2f2824" },
};

const purpleSweetPotatoDough: CookieDough = {
  edge: "#7b4a3a",
  toasted: "#9a7196",
  face: "#b797bd",
  hole: "#77507a",
  mixIn: null,
};

const chocolateChipDough: CookieDough = {
  edge: "#8a4a1c",
  toasted: "#c07a38",
  face: "#dc9c57",
  hole: "#9a5a26",
  mixIn: { type: "chips", color: "#4a271a" },
};

const lemonDough: CookieDough = {
  edge: "#ad6625",
  toasted: "#ebbd45",
  face: "#fae382",
  hole: "#c08f2c",
  mixIn: null,
};

const cocoaCoreDough: CookieDough = {
  edge: "#ad6625",
  toasted: "#dda052",
  face: "#f7ddac",
  hole: "#5a3425",
  mixIn: { type: "core", color: "#94604a" },
};

const berryDough: CookieDough = {
  edge: "#6b2820",
  toasted: "#a2453f",
  face: "#c1605a",
  hole: "#7f332d",
  mixIn: null,
};

/** 1問の中で見た目が重ならないよう、手元の並びの順に使う。並びの近いものほど、明るさと色を離す。 */
export const cookieDoughs: readonly CookieDough[] = [
  plainDough,
  cocoaDough,
  strawberryDough,
  matchaDough,
  sesameDough,
  purpleSweetPotatoDough,
  chocolateChipDough,
  lemonDough,
  cocoaCoreDough,
  berryDough,
];
