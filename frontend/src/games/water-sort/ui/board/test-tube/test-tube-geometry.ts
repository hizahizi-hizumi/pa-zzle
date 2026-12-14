/** 最下段だけ大きく見えず、同じ高さの層として数えられるよう底を浅い楕円にする。 */
export const TUBE_VIEW_WIDTH = 36;
export const TUBE_VIEW_HEIGHT = 100;
export const TUBE_VIEW_BOX = `0 0 ${TUBE_VIEW_WIDTH} ${TUBE_VIEW_HEIGHT}`;

export const TUBE_INNER = {
  left: 3,
  right: 33,
  slotTop: 12.5,
  bottom: 96.6,
  bottomDepth: 7,
} as const;

export const TUBE_OUTER = {
  left: 1.6,
  right: 34.4,
  bottom: 98,
} as const;

export const TUBE_WALL_THICKNESS = TUBE_INNER.left - TUBE_OUTER.left;

export const TUBE_RIM = {
  left: 0.4,
  right: 35.6,
  top: 0.6,
  bottom: 4.4,
} as const;

export const STOPPER_HEAD_TOP = -4.4;

/** 内側と外側の丸みの始点を揃えるため共用する。 */
export const TUBE_BOTTOM_ARC_TOP = TUBE_INNER.bottom - TUBE_INNER.bottomDepth;

export const TUBE_SLOT_HEIGHT = (TUBE_INNER.bottom - TUBE_INNER.slotTop) / 4;

export const LIQUID_BOX_STYLE = {
  left: `${(TUBE_INNER.left / TUBE_VIEW_WIDTH) * 100}%`,
  right: `${((TUBE_VIEW_WIDTH - TUBE_INNER.right) / TUBE_VIEW_WIDTH) * 100}%`,
  top: `${TUBE_INNER.slotTop}%`,
  bottom: `${TUBE_VIEW_HEIGHT - TUBE_INNER.bottom}%`,
  borderRadius: `0 0 50% 50% / 0 0 ${(TUBE_INNER.bottomDepth / (TUBE_INNER.bottom - TUBE_INNER.slotTop)) * 100}% ${(TUBE_INNER.bottomDepth / (TUBE_INNER.bottom - TUBE_INNER.slotTop)) * 100}%`,
} as const;

/** 箱の上端を0、下端を1とする割合。 */
function getSurfaceRatio(filledSlots: number): number {
  return (
    (TUBE_INNER.bottom - TUBE_SLOT_HEIGHT * filledSlots) / TUBE_VIEW_HEIGHT
  );
}

/** 傾けた液があふれ始める境界。 */
export const TUBE_MOUTH_RATIO = (TUBE_RIM.top + TUBE_RIM.bottom) / 2 / 100;

export const TUBE_OUTLINE_POINTS = [
  [TUBE_RIM.left, TUBE_RIM.top],
  [TUBE_RIM.right, TUBE_RIM.top],
  [TUBE_OUTER.left, TUBE_BOTTOM_ARC_TOP],
  [TUBE_OUTER.right, TUBE_BOTTOM_ARC_TOP],
  [TUBE_VIEW_WIDTH / 2, TUBE_OUTER.bottom],
] as const;

export const CLAMP_JAW = {
  top: TUBE_RIM.bottom + 0.6,
  bottom: TUBE_INNER.slotTop - 1.6,
} as const;

/** 描画と、注ぐ動きのはみ出し検査で同じ点を参照する。 */
export const CLAMP_HANDLE_TIP_POINTS = [
  [50.4, 2.4],
  [48.8, -0.8],
] as const;

export const _private = { getSurfaceRatio };
