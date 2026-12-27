/** 持っている試験管を盤面から浮かせて見せる影。注ぐ間は、傾きに合わせて動かす。 */
export const HELD_SHADOW_OFFSET_PX = 6;
export const HELD_SHADOW_BLUR_PX = 5;

export const HELD_SHADOW_PROPERTIES = {
  x: "--held-shadow-x",
  y: "--held-shadow-y",
  blur: "--held-shadow-blur",
} as const;

export const heldShadowFilter = `drop-shadow(var(${HELD_SHADOW_PROPERTIES.x}, 0px) var(${HELD_SHADOW_PROPERTIES.y}, ${HELD_SHADOW_OFFSET_PX}px) var(${HELD_SHADOW_PROPERTIES.blur}, ${HELD_SHADOW_BLUR_PX}px) color-mix(in oklab, transparent 65%, var(--play-own-color)))`;
