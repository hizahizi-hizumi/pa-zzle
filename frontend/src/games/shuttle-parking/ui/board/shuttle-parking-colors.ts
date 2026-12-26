import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";

type ShuttleParkingColorPaint = {
  /** 車体と、列に並ぶ人。 */
  body: string;
  /** 車の空いた席。 */
  shade: string;
};

export const shuttleParkingColorPaints = {
  a: { body: "#e0483e", shade: "#a82c25" },
  b: { body: "#2f6fd0", shade: "#1c4c98" },
  c: { body: "#f3b61f", shade: "#c08a08" },
  d: { body: "#7d4bb0", shade: "#573083" },
  e: { body: "#2c9c5e", shade: "#1b6f41" },
  f: { body: "#f294bd", shade: "#cf6695" },
} as const satisfies Record<ShuttleParkingColor, ShuttleParkingColorPaint>;

/** 車体の上でも見える、車に乗った人の色。 */
export const SEATED_PERSON_COLOR = "#fff6e6";

export const shuttleParkingColorNames = {
  a: "赤",
  b: "青",
  c: "黄",
  d: "紫",
  e: "緑",
  f: "桃",
} as const satisfies Record<ShuttleParkingColor, string>;
