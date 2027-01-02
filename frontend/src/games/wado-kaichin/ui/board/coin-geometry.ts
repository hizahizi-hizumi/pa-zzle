import {
  isWadoKaichinPlaceBeforeCenter,
  type WadoKaichinPlace,
} from "@/games/wado-kaichin/puzzle/rules";

/** 硬貨の図の座標。硬貨の中心を原点、直径を 200 とする。 */
export const coinGeometry = {
  radius: 100,
  holeHalfSize: 28,
  kanjiSize: 38,
  kanjiDistance: 73,
  centerKanjiSize: 46,
  /** 矢印の先と根元を、穴の縁とまわりの漢字の両方から同じだけ離す。 */
  arrowNear: 33,
  arrowFar: 49,
  arrowHeadHalfWidth: 6,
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

export function isCoinPlaceHorizontal(place: WadoKaichinPlace): boolean {
  return directionByPlace[place].y === 0;
}

export function getCoinKanjiPoint(place: WadoKaichinPlace): CoinPoint {
  return getPointAt(place, coinGeometry.kanjiDistance);
}

/**
 * 熟語を読む向きの矢印。左と上の漢字からは穴へ、右と下の漢字へは穴から向かう。
 * 直角の先は線の中心より外へ尖るので、どの太さでも先が同じ所で止まるように、その分だけ手前で終える。
 */
export function getCoinArrow(
  place: WadoKaichinPlace,
  strokeWidth: number,
): { start: CoinPoint; end: CoinPoint } {
  const { arrowNear, arrowFar } = coinGeometry;
  const tipReach = strokeWidth / Math.SQRT2;
  return isWadoKaichinPlaceBeforeCenter(place)
    ? {
        start: getPointAt(place, arrowFar),
        end: getPointAt(place, arrowNear + tipReach),
      }
    : {
        start: getPointAt(place, arrowNear),
        end: getPointAt(place, arrowFar - tipReach),
      };
}

/** 帯と穴の札の境目に、下の硬貨の色が細く残らないように、帯を札の下へ差し込む長さ。 */
const BAND_OVERLAP = 1;

/** まわりの漢字と穴をつなぐ帯。穴の縁から硬貨の縁まで、穴と同じ幅で通る。 */
export function getCoinBand(place: WadoKaichinPlace): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const { radius, holeHalfSize } = coinGeometry;
  const { x, y } = directionByPlace[place];
  const innerEdge = holeHalfSize - BAND_OVERLAP;
  const length = radius - innerEdge;
  const middle = (radius + innerEdge) / 2;
  const width = y === 0 ? length : 2 * holeHalfSize;
  const height = y === 0 ? 2 * holeHalfSize : length;
  return {
    x: x * middle - width / 2,
    y: y * middle - height / 2,
    width,
    height,
  };
}
