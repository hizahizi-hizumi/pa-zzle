import type { CSSProperties } from "react";

import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";

// 絵の決まり: 新版画の夜景。輪郭線を引かず、平らな色面を重ねる。明かりは左上に1つ。
// 色は、藍（夜）・木と紙・墨・朱の4つだけ。朱は「いま手にしているもの」にだけ使う。
export const palette = {
  sky: "#0e1830",
  skyLow: "#2b4470",
  hill: "#0a1226",
  river: "#182a4c",
  riverLine: "#294373",
  lamp: "#e8b873",
  bench: "#4d382c",
  benchFar: "#5f4636",
  benchDark: "#39291f",
  paper: "#e2cba2",
  paperLight: "#ecd9b6",
  paperDark: "#d3b98c",
  paperShade: "#a98a5f",
  label: "#f7eedb",
  ink: "#1b1820",
  straw: "#b58c50",
  strawDark: "#7d5c33",
  red: "#cf4229",
  redDark: "#96291a",
} as const;

/** 盤面の幅を100とした長さ（cqw）で表す矩形。 */
export type Rect = { left: number; top: number; width: number; height: number };

export const BOARD_HEIGHT = 123.5;
export const BENCH_TOP = 27;
/** 筒の口の高さから作業台の奥の縁まで。地の絵は、この目印を測って位置を合わせる。 */
export const markRect: Rect = {
  left: 40,
  top: 0,
  width: 20,
  height: BENCH_TOP,
};
/** 筒は作業台の奥に立つ。下の端は、上の段の玉のあいだに収まる。 */
export const tubeRect: Rect = {
  left: 40.75,
  top: -4,
  width: 18.5,
  height: 41,
};

const CARD = { width: 48.5, height: 36.5 };

export const placeRects: readonly Rect[] = [0, 1, 2, 3].map((index) => ({
  left: (index % 2) * 51.5,
  top: 29.5 + Math.floor(index / 2) * 39,
  ...CARD,
}));

export const operatorRects: readonly Rect[] = [0, 1, 2, 3].map((index) => ({
  left: index * 25.6,
  top: 108,
  width: 23.2,
  height: 15.5,
}));

/** 玉の半径。詰めた数の個数だけで決め、値では変えない。 */
const BALL_RADII = [15.5, 16.5, 17.4, 18] as const;
const BALL_BOTTOM = 34.6;

export function getBallRadius(card: Make24WorldCard): number {
  return BALL_RADII[card.numbers.length - 1] ?? 18;
}

export function getBallCenter(index: number, radius: number) {
  const rect = placeRects[index]!;
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + BALL_BOTTOM - radius,
  };
}

export function toStyle(rect: Rect): CSSProperties {
  return {
    left: `${rect.left}cqw`,
    top: `${rect.top}cqw`,
    width: `${rect.width}cqw`,
    height: `${rect.height}cqw`,
  };
}

/** クリア演出の時刻（ミリ秒）。音は 700・800・900 で上がり、1000 で仕上げが鳴る。 */
export const clearTimes = {
  packed: 310,
  inTube: 640,
  launch: 700,
  burst: 1000,
  end: 2400,
} as const;

/** 打ち上げを見上げるとき、手前の景色が下がる量。 */
export const LOOK_UP = "50dvh";
export const LOOK_UP_RATIO = 0.5;

/** 盤面が、地の絵へ筒と作業台の位置を知らせる目印。 */
export const TUBE_MARK = "data-hanabi-tube";
