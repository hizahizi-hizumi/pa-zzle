import type { CSSProperties } from "react";

export type TubePoint = readonly [number, number];

/** 長さは、幅 345 の盤面に描いたときの px。 */
export type TubeGeometry = {
  /** 胴の左右の空きを含めた幅。 */
  width: number;
  /** 口の上の空きを含めた、底までの高さ。 */
  height: number;
  viewBox: string;
  inner: { left: number; right: number };
  /** 底の半円が始まる高さ。 */
  bottomArcTop: number;
  slotHeight: number;
  /** 口から底までの、ガラスの形。口が開いて見えるよう、上の辺は描かない。 */
  bodyPath: string;
};

export const TUBE_HEIGHT = 203;
/** ガラスの口の高さ。傾けた液は、ここからあふれ始める。 */
export const TUBE_MOUTH_Y = 6;
/** 試験管の箱の左右の端から、胴までの空き。 */
export const TUBE_SIDE_INSET = 3.5;
/** 4段を満たした液面の高さ。ここより上に、栓が入る。 */
export const TUBE_FULL_SURFACE_Y = 29;
export const TUBE_SLOT_COUNT = 4;
export const STOPPER_HEAD_TOP = -5;
/** 口の縁が外へ反る幅と、反り始める高さ。 */
const LIP_FLARE = { width: 2.8, bottomY: 13 } as const;

const STANDARD_TUBE_WIDTH = 50;
export const STANDARD_TUBE_ASPECT_RATIO =
  (STANDARD_TUBE_WIDTH + TUBE_SIDE_INSET * 2) / TUBE_HEIGHT;

/** 底の丸みで減る分だけいちばん下の段を高くし、どの段も同じ量に見せる。 */
const BOTTOM_SLOT_EXTRA_RATIO = 0.215;

const ASPECT_RATIO_PRECISION = 1e4;
const geometryByAspectRatio = new Map<number, TubeGeometry>();

function createTubeGeometry(aspectRatio: number): TubeGeometry {
  const width = aspectRatio * TUBE_HEIGHT;
  const inner = {
    left: TUBE_SIDE_INSET,
    right: width - TUBE_SIDE_INSET,
  };
  const radius = (inner.right - inner.left) / 2;
  const bottomArcTop = TUBE_HEIGHT - radius;
  return {
    width,
    height: TUBE_HEIGHT,
    viewBox: `0 0 ${width} ${TUBE_HEIGHT}`,
    inner,
    bottomArcTop,
    slotHeight:
      (TUBE_HEIGHT - TUBE_FULL_SURFACE_Y - BOTTOM_SLOT_EXTRA_RATIO * radius) /
      TUBE_SLOT_COUNT,
    bodyPath: [
      `M${inner.left - LIP_FLARE.width} ${TUBE_MOUTH_Y}`,
      `Q${inner.left} ${TUBE_MOUTH_Y} ${inner.left} ${LIP_FLARE.bottomY}`,
      `V${bottomArcTop}`,
      `A${radius} ${radius} 0 0 0 ${inner.right} ${bottomArcTop}`,
      `V${LIP_FLARE.bottomY}`,
      `Q${inner.right} ${TUBE_MOUTH_Y} ${inner.right + LIP_FLARE.width} ${TUBE_MOUTH_Y}`,
    ].join(""),
  };
}

/** 本数が多い盤面では、試験管の長さを変えずに細くする。 */
export function getTubeGeometry(
  aspectRatio = STANDARD_TUBE_ASPECT_RATIO,
): TubeGeometry {
  const key = Math.round(aspectRatio * ASPECT_RATIO_PRECISION);
  const known = geometryByAspectRatio.get(key);
  if (known) {
    return known;
  }
  const geometry = createTubeGeometry(aspectRatio);
  geometryByAspectRatio.set(key, geometry);
  return geometry;
}

export function getTubeGeometryOf({
  width,
  height,
}: {
  width: number;
  height: number;
}): TubeGeometry {
  return width > 0 && height > 0
    ? getTubeGeometry(width / height)
    : getTubeGeometry();
}

export function getSurfaceY(
  { height, slotHeight, inner }: TubeGeometry,
  filledSlots: number,
): number {
  const bottomSlotExtra =
    ((inner.right - inner.left) / 2) * BOTTOM_SLOT_EXTRA_RATIO;
  return (
    height -
    slotHeight * filledSlots -
    bottomSlotExtra * Math.min(1, filledSlots)
  );
}

/** 1段の液の重心。底の丸みのあるいちばん下の段も、ほかの段と同じように液の真ん中になる。 */
export function getSlotCenter(geometry: TubeGeometry, slot: number): TubePoint {
  const { width, height, inner } = geometry;
  const x = width / 2;
  if (slot > 0) {
    return [x, getSurfaceY(geometry, slot + 0.5)];
  }
  const radius = (inner.right - inner.left) / 2;
  const straightHeight = height - getSurfaceY(geometry, 1) - radius;
  const straightArea = 2 * radius * straightHeight;
  const arcArea = (Math.PI * radius ** 2) / 2;
  const centerAboveBottom =
    (straightArea * (radius + straightHeight / 2) +
      arcArea * (radius - (4 * radius) / (3 * Math.PI))) /
    (straightArea + arcArea);
  return [x, height - centerAboveBottom];
}

/** 液を収める箱の高さを 100 とした、底から液面まで。 */
export function getFillPercent(
  geometry: TubeGeometry,
  filledSlots: number,
): number {
  return (
    ((geometry.height - getSurfaceY(geometry, filledSlots)) /
      (geometry.height - TUBE_FULL_SURFACE_Y)) *
    100
  );
}

/** 底を試験管の底に揃えて重ねる箱の、CSS の border-radius に渡す底の丸みの高さ。 */
export function getBottomRadius(
  { height, bottomArcTop }: TubeGeometry,
  boxHeight = height,
): string {
  return `${((height - bottomArcTop) / boxHeight) * 100}%`;
}

/** 試験管の箱を囲む線の、CSS の border-radius に渡す底の丸みの高さ。底の丸みと離れ方が揃うよう、円にする。 */
export function getTubeBoxBottomRadius({
  width,
  height,
}: TubeGeometry): string {
  return `${(width / 2 / height) * 100}%`;
}

export function getLiquidBoxStyle(geometry: TubeGeometry): CSSProperties {
  const { width, height, inner } = geometry;
  const sideInset = `${(inner.left / width) * 100}%`;
  const bottomRadius = getBottomRadius(geometry, height - TUBE_FULL_SURFACE_Y);
  return {
    left: sideInset,
    right: sideInset,
    top: `${(TUBE_FULL_SURFACE_Y / height) * 100}%`,
    bottom: 0,
    borderRadius: `0 0 50% 50% / 0 0 ${bottomRadius} ${bottomRadius}`,
  };
}

export function getTubeOutlinePoints({
  width,
  height,
  inner,
  bottomArcTop,
}: TubeGeometry): readonly TubePoint[] {
  return [
    [0, 0],
    [width, 0],
    [inner.left, bottomArcTop],
    [inner.right, bottomArcTop],
    [width / 2, height],
  ];
}
