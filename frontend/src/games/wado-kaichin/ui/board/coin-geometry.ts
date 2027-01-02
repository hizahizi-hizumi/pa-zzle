import {
  isWadoKaichinPlaceBeforeCenter,
  type WadoKaichinPlace,
} from "@/games/wado-kaichin/puzzle/rules";

/** 硬貨の図の座標。硬貨の中心を原点、直径を 200 とする。 */
export const coinGeometry = {
  radius: 100,
  holeHalfSize: 30,
  kanjiSize: 40,
  kanjiDistance: 72,
  centerKanjiSize: 50,
  arrowNear: 34,
  arrowFar: 50,
} as const;

const directionByPlace = {
  left: { x: -1, y: 0 },
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
} as const satisfies Record<WadoKaichinPlace, { x: number; y: number }>;

type CoinPoint = { x: number; y: number };

function getPointAt(place: WadoKaichinPlace, distance: number): CoinPoint {
  const { x, y } = directionByPlace[place];
  return { x: x * distance, y: y * distance };
}

export function getCoinKanjiPoint(place: WadoKaichinPlace): CoinPoint {
  return getPointAt(place, coinGeometry.kanjiDistance);
}

/** 熟語を読む向きの矢印。左と上の漢字からは穴へ、右と下の漢字へは穴から向かう。 */
export function getCoinArrow(place: WadoKaichinPlace): {
  start: CoinPoint;
  end: CoinPoint;
} {
  const near = getPointAt(place, coinGeometry.arrowNear);
  const far = getPointAt(place, coinGeometry.arrowFar);
  return isWadoKaichinPlaceBeforeCenter(place)
    ? { start: far, end: near }
    : { start: near, end: far };
}
