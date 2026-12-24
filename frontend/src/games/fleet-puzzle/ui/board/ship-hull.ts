/**
 * 真上から見た船体の輪郭。端のマスの中心を原点に、マス幅を 1 とし、舳先を左に、艫を右に向ける。
 * `hull` は白い縁まで含めた外の形、`deck` はその内側の甲板。
 */
export const HULL_HALF_WIDTH = 0.3;
export const DECK_HALF_WIDTH = 0.23;

/** 隣のマスの船体との間に細い筋が見えないよう、続く側をマスの縁からわずかにはみ出させる。 */
export const SEAM_REACH = 0.51;

type HullExtent = {
  /** 端のマスの中心から、舳先の先まで。 */
  bowReach: number;
  /** 端のマスの中心から、艫の先まで。 */
  sternReach: number;
  halfWidth: number;
};

const warshipExtent: HullExtent = {
  bowReach: 0.46,
  sternReach: 0.44,
  halfWidth: HULL_HALF_WIDTH,
};

/** 1マスの船。続く船の端と見分けられるよう、幅も長さも少し小さくする。 */
const gunboatExtent: HullExtent = {
  bowReach: 0.44,
  sternReach: 0.42,
  halfWidth: 0.27,
};

export function getHullExtent(length: number): HullExtent {
  return length === 1 ? gunboatExtent : warshipExtent;
}

/** 舳先から右舷を経て艫へ、左舷を戻って舳先へ閉じる。舳先と艫の間は、呼ぶ側が直線でつなぐ。 */
const outlineParts = {
  hull: {
    bowStart: "M-.46 0C-.32 -.17 -.06 -.3 .3 -.3",
    stern: "c.21 0 .32 .13 .32 .3s-.11 .3 -.32 .3",
    bowEnd: "H.3C-.06 .3 -.32 .17 -.46 0Z",
  },
  deck: {
    bowStart: "M-.341 0C-.229 -.139 -.025 -.23 .3 -.23",
    stern: "c.168 0 .25 .099 .25 .23s-.082 .23 -.25 .23",
    bowEnd: "H.3C-.025 .23 -.229 .139 -.341 0Z",
  },
} as const;

/** 艫の丸みが始まる所。端のマスの中心から測る。 */
const STERN_CURVE_START = 0.12;

export const bowPaths = {
  hull: `${outlineParts.hull.bowStart}H${SEAM_REACH}V${HULL_HALF_WIDTH}${outlineParts.hull.bowEnd}`,
  deck: `${outlineParts.deck.bowStart}H${SEAM_REACH}V${DECK_HALF_WIDTH}${outlineParts.deck.bowEnd}`,
} as const;

export const sternPaths = {
  hull: `M-${SEAM_REACH} -${HULL_HALF_WIDTH}H${STERN_CURVE_START}${outlineParts.hull.stern}H-${SEAM_REACH}Z`,
  deck: `M-${SEAM_REACH} -${DECK_HALF_WIDTH}H${STERN_CURVE_START}${outlineParts.deck.stern}H-${SEAM_REACH}Z`,
} as const;

export const gunboatPaths = {
  hull: "M-.44 0C-.32 -.15 -.14 -.27 .06 -.27H.14C.32 -.27 .42 -.15 .42 0S.32 .27 .14 .27H.06C-.14 .27 -.32 .15 -.44 0Z",
  deck: "M-.321 0C-.236 -.122 -.112 -.2 .06 -.2H.14C.285 -.2 .35 -.115 .35 0S.285 .2 .14 .2H.06C-.112 .2 -.236 .122 -.321 0Z",
} as const;

/** 1隻の船体の輪郭を、継ぎ目の無い1本の線にする。左端のマスの中心を原点にする。 */
export function getHullOutline(length: number): string {
  const { bowStart, stern, bowEnd } = outlineParts.hull;
  return length === 1
    ? gunboatPaths.hull
    : `${bowStart}H${length - 1 + STERN_CURVE_START}${stern}${bowEnd}`;
}
