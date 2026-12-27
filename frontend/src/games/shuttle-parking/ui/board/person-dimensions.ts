import type { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

/** 足元の中央を原点に描く人の、1人分の場所。 */
export const PERSON_SIZE = { width: 100, height: 144 } as const;
export const PERSON_HEAD = { centerY: -122, radius: 22 } as const;
/** 人の体に描く形の、上端の高さと大きさ。頭と体を1人に見せるため、間をわずかだけ空ける。 */
export const PERSON_BODY = { top: -95, scale: 38 } as const;
/** 体の中ほどから足元までの、左右の脚。中央からの空きと太さ。 */
export const PERSON_LEG = { gap: 5, width: 13 } as const;
/** 席の半径を1とした、席の形の大きさ。 */
export const SEAT_GLYPH_SCALE = 1.12;

type BodyGlyph =
  (typeof shuttleParkingColorPaints)[keyof typeof shuttleParkingColorPaints]["glyph"];

/** `playGlyphPaths` の、中心から上端まで。 */
const glyphTops = {
  circle: 0.86,
  triangle: 0.92,
  square: 0.76,
  diamond: 1.06,
  cross: 0.96,
  down: 0.8,
} as const satisfies Record<BodyGlyph, number>;

/** 体の形によらず頭との間が同じになる、体の中心の高さ。 */
export function getPersonBodyCenterY(glyph: BodyGlyph): number {
  return PERSON_BODY.top + glyphTops[glyph] * PERSON_BODY.scale;
}
