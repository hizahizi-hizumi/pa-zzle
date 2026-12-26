import type { CSSProperties } from "react";

export type TubePoint = readonly [number, number];

/** 長さは、幅 345 の盤面に描いたときの px。左上は口の縁の角。 */
export type TubeGeometry = {
  /** 口の縁の幅。 */
  width: number;
  /** 口の縁の上端から底まで。 */
  height: number;
  viewBox: string;
  inner: { left: number; right: number };
  /** 底の半円が始まる高さ。 */
  bottomArcTop: number;
  slotHeight: number;
  /** 口の縁より下の、ガラスの形。 */
  bodyPath: string;
};

export const TUBE_HEIGHT = 203;
export const TUBE_RIM_HEIGHT = 6;
/** 口の縁の両側の、胴からの張り出し。 */
export const TUBE_RIM_OVERHANG = 3.5;
/** 4段を満たした液面の高さ。ここより上に、試験管立ての横木と栓が入る。 */
export const TUBE_FULL_SURFACE_Y = 29;
export const TUBE_SLOT_COUNT = 4;
export const STOPPER_HEAD_TOP = -5;

/** 傾けた液があふれ始める高さ。 */
export const TUBE_MOUTH_Y = TUBE_RIM_HEIGHT / 2;

const STANDARD_TUBE_WIDTH = 50;
export const STANDARD_TUBE_ASPECT_RATIO =
  (STANDARD_TUBE_WIDTH + TUBE_RIM_OVERHANG * 2) / TUBE_HEIGHT;

/** 底の丸みで減る分だけいちばん下の段を高くし、どの段も同じ量に見せる。 */
const BOTTOM_SLOT_EXTRA_RATIO = 0.215;

const ASPECT_RATIO_PRECISION = 1e4;
const geometryByAspectRatio = new Map<number, TubeGeometry>();

function createTubeGeometry(aspectRatio: number): TubeGeometry {
  const width = aspectRatio * TUBE_HEIGHT;
  const inner = {
    left: TUBE_RIM_OVERHANG,
    right: width - TUBE_RIM_OVERHANG,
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
    bodyPath: `M${inner.left} ${TUBE_RIM_HEIGHT}V${bottomArcTop}A${radius} ${radius} 0 0 0 ${inner.right} ${bottomArcTop}V${TUBE_RIM_HEIGHT}Z`,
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

/** 口の縁の幅の箱を囲む線の、CSS の border-radius に渡す底の丸みの高さ。底の丸みと離れ方が揃うよう、円にする。 */
export function getRimBottomRadius({ width, height }: TubeGeometry): string {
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
