import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";

type ShuttleParkingColorPaint = {
  /** 車体と、列に並ぶ人の服。 */
  body: string;
  /** 車の空いた席。 */
  shade: string;
  /** 車に乗った人の服。車体と見分ける。 */
  light: string;
};

/** どちらの画面の明るさでも同じ値を使う。 */
export const shuttleParkingColorPaints = {
  a: { body: "#e0483e", shade: "#a82c25", light: "#ec8780" },
  b: { body: "#2f6fd0", shade: "#1c4c98", light: "#7ba3e3" },
  c: { body: "#f3b61f", shade: "#c08a08", light: "#f8d274" },
  d: { body: "#7d4bb0", shade: "#573083", light: "#ae8dd0" },
  e: { body: "#2c9c5e", shade: "#1b6f41", light: "#7cc59b" },
  f: { body: "#f294bd", shade: "#cf6695", light: "#f8c0d8" },
} as const satisfies Record<ShuttleParkingColor, ShuttleParkingColorPaint>;

/** 駐車場と待機枠の地面。 */
export const SHUTTLE_PARKING_FLOOR_CLASS_NAME =
  "bg-[#e6e4de] dark:bg-[#37342d]";

export const shuttleParkingColorNames = {
  a: "赤",
  b: "青",
  c: "黄",
  d: "紫",
  e: "緑",
  f: "桃",
} as const satisfies Record<ShuttleParkingColor, string>;
