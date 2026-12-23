import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";

type ShuttleParkingColorPaint = {
  body: string;
  /** 屋根と、乗客の頭。 */
  light: string;
  /** 縁取りと、屋根の開いた車の床。 */
  dark: string;
};

/** どちらの画面の明るさでも同じ値を使う。 */
export const shuttleParkingColorPaints = {
  a: { body: "#e0393f", light: "#f2676a", dark: "#8f1b22" },
  b: { body: "#2b6be4", light: "#5e93f5", dark: "#143c8c" },
  c: { body: "#f0ab17", light: "#fbc84e", dark: "#8f5d00" },
  d: { body: "#8c4fc0", light: "#ae7ade", dark: "#4d2473" },
  e: { body: "#22a052", light: "#4fc27a", dark: "#0d5a2b" },
  f: { body: "#f06cae", light: "#fb9bca", dark: "#99306a" },
} as const satisfies Record<ShuttleParkingColor, ShuttleParkingColorPaint>;

export const shuttleParkingColorNames = {
  a: "赤",
  b: "青",
  c: "黄",
  d: "紫",
  e: "緑",
  f: "桃",
} as const satisfies Record<ShuttleParkingColor, string>;
