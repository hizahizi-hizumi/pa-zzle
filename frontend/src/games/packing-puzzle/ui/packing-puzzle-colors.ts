import type { CSSProperties } from "react";

export const packingPuzzleColors = {
  cloth: "#f2e0d9",
  "cloth-stripe": "#ecd3ca",
  tin: "#1c6166",
  "tin-lip": "#3b9092",
  "tin-print": "#ecc987",
  "tin-paper": "#fffaf0",
  "tin-paper-crease": "#eadfca",
  sheet: "#8b939a",
  "sheet-paper": "#e9dcc4",
  "sheet-trace": "#d9c6a3",
  shadow: "rgb(66 40 30 / 0.24)",
  nest: "rgb(66 40 30 / 0.62)",
  landing: "rgb(66 40 30 / 0.34)",
  blocked: "#a00016",
  "blocked-edge": "#fffaf0",
  focus: "#1b5fd0",
  "round-cookie-card": "#dcc29a",
  "round-cookie-edge": "#a97a48",
  "round-cookie": "#cfa06a",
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

/** 1問の中で見た目が重ならないよう、手元の並びの順に使う。並びの近いものほど、明るさと色を離す。 */
export const cookieDoughs: readonly CookieDough[] = [
  // プレーン
  {
    edge: "#ad6625",
    toasted: "#dda052",
    face: "#f3cd8b",
    hole: "#b97a35",
    mixIn: null,
  },
  // ココア
  {
    edge: "#3f2217",
    toasted: "#613625",
    face: "#7d4c38",
    hole: "#432519",
    mixIn: null,
  },
  // いちご
  {
    edge: "#ad6625",
    toasted: "#e08f74",
    face: "#f2ada3",
    hole: "#c06a5a",
    mixIn: null,
  },
  // 抹茶
  {
    edge: "#8a5f22",
    toasted: "#a29a45",
    face: "#b9c272",
    hole: "#7d7f35",
    mixIn: null,
  },
  // 黒ごま
  {
    edge: "#8a6238",
    toasted: "#c0a780",
    face: "#dfd2bb",
    hole: "#97805f",
    mixIn: { type: "sesame", color: "#40342c" },
  },
  // 紫いも
  {
    edge: "#7b4a3a",
    toasted: "#9a7196",
    face: "#b797bd",
    hole: "#77507a",
    mixIn: null,
  },
  // チョコチップ
  {
    edge: "#8a4a1c",
    toasted: "#c07a38",
    face: "#dc9c57",
    hole: "#9a5a26",
    mixIn: { type: "chips", color: "#4a271a" },
  },
  // レモン
  {
    edge: "#ad6625",
    toasted: "#ebbd45",
    face: "#fae382",
    hole: "#c08f2c",
    mixIn: null,
  },
  // ココアを巻いたプレーン
  {
    edge: "#ad6625",
    toasted: "#dda052",
    face: "#f7ddac",
    hole: "#d9a878",
    mixIn: { type: "core", color: "#7d4c38" },
  },
  // ベリー
  {
    edge: "#6b2820",
    toasted: "#a2453f",
    face: "#c1605a",
    hole: "#7f332d",
    mixIn: null,
  },
  // かぼちゃ
  {
    edge: "#9a4f16",
    toasted: "#da7f2b",
    face: "#f0a04a",
    hole: "#a85a1a",
    mixIn: null,
  },
  // プレーンを巻いた抹茶
  {
    edge: "#8a5f22",
    toasted: "#a29a45",
    face: "#b9c272",
    hole: "#b97a35",
    mixIn: { type: "core", color: "#f7ddac" },
  },
];

export const plainDough = cookieDoughs[0]!;
export const cocoaDough = cookieDoughs[1]!;
