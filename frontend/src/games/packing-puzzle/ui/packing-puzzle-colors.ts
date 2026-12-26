import type { CSSProperties } from "react";

const packingPuzzleColors = {
  tin: "#2c7475",
  /** 缶の底。背景と同じ色みのまま暗くし、物が入る所に見せる。 */
  "tin-floor":
    "color-mix(in oklab, var(--play-ground-color) 84%, var(--play-line-color))",
  "tin-lip": "#8fc4bf",
  "tin-print": "#ecc987",
  focus: "#1b5fd0",
  "round-cookie-card": "#dcc29a",
  "round-cookie": "#a87d4c",
} as const;

export const packingPuzzleColorStyle = Object.fromEntries(
  Object.entries(packingPuzzleColors).map(([name, color]) => [
    `--packing-${name}`,
    color,
  ]),
) as CSSProperties;

export type CookieDough = {
  face: string;
  /** 1マスに1つ付ける、焼き穴か混ぜ物の色。 */
  mark: string;
  /** 印の形。`null` は焼き穴だけ、`core` は真ん中に通した別の生地、`chips`・`sesame` は混ぜた粒。 */
  mixIn: "core" | "chips" | "sesame" | null;
};

export const plainDough: CookieDough = {
  face: "#eebf77",
  mark: "#a8691f",
  mixIn: null,
};

export const cocoaDough: CookieDough = {
  face: "#85523d",
  mark: "#4b291c",
  mixIn: null,
};

const strawberryDough: CookieDough = {
  face: "#eda597",
  mark: "#b85f52",
  mixIn: null,
};

const matchaDough: CookieDough = {
  face: "#b3c06b",
  mark: "#6f7a2c",
  mixIn: null,
};

const sesameDough: CookieDough = {
  face: "#cdc2b1",
  mark: "#51463c",
  mixIn: "sesame",
};

const purpleSweetPotatoDough: CookieDough = {
  face: "#a98cb8",
  mark: "#694a7a",
  mixIn: null,
};

const chocolateChipDough: CookieDough = {
  face: "#d18a45",
  mark: "#552d1b",
  mixIn: "chips",
};

const lemonDough: CookieDough = {
  face: "#f7e07a",
  mark: "#b48a1c",
  mixIn: null,
};

const cocoaCoreDough: CookieDough = {
  face: "#f6e6c9",
  mark: "#85523d",
  mixIn: "core",
};

const berryDough: CookieDough = {
  face: "#bb554e",
  mark: "#75241f",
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
