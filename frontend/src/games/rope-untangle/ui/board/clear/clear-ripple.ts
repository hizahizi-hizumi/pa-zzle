import {
  getDistance,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  getRopeCurvePoint,
  getSagDirection,
  movePoint,
  type RopeCurve,
} from "@/games/rope-untangle/ui/board/rope-curve";
import { SLIDE_MS } from "@/games/rope-untangle/ui/board/rope-motion";

/** 最後の手の、端が滑る動きと、差す音とほどける音が終わるまで。 */
const RIPPLE_START_MS = SLIDE_MS + 340;
/** 最後に差した穴から、輪の反対側の穴まで弾みが伝わる長さ。 */
const RIPPLE_MS = 640;
/** 弾んだ端から、反対の端までロープを波が走る長さ。 */
const WAVE_MS = 440;
const PEG_BOUNCE_MS = 260;

/** 両回りの弾みが、輪の反対側で出会う時刻。 */
export const CLEAR_FINISH_MS = RIPPLE_START_MS + RIPPLE_MS;
export const CLEAR_MOTION_MS = CLEAR_FINISH_MS + WAVE_MS;

const PEG_BOUNCE_RATIO = 0.4;
/** 長いロープを走る波の高さと、波の幅の半分。盤の座標。 */
const WAVE_HEIGHT = 12;
const WAVE_REACH = 34;
/** 短いロープで波が折れて見えないよう、ロープの長さに対する割合の上限を付ける。 */
const WAVE_HEIGHT_SHARE = 0.07;
const WAVE_REACH_SHARE = 0.26;
const SEGMENT_COUNT = 40;

/** 輪を近いほうへ回ったときに、起点の穴から離れている割合。反対側の穴で 1。 */
function getRingShare(holeCount: number, origin: number, hole: number): number {
  const distance = Math.abs(hole - origin);
  return Math.min(distance, holeCount - distance) / (holeCount / 2);
}

export function getBounceStartMs(
  holeCount: number,
  origin: number,
  hole: number,
): number {
  return RIPPLE_START_MS + getRingShare(holeCount, origin, hole) * RIPPLE_MS;
}

/** 弾みが輪を回る間の、割合に当たる時刻。 */
export function getRippleMs(share: number): number {
  return RIPPLE_START_MS + share * RIPPLE_MS;
}

/** 弾んでいる端の大きさ。弾む前と後は 1。 */
export function getBounceScale(bounceStartMs: number, elapsedMs: number) {
  const progress = (elapsedMs - bounceStartMs) / PEG_BOUNCE_MS;
  return progress <= 0 || progress >= 1
    ? 1
    : 1 + PEG_BOUNCE_RATIO * Math.sin(Math.PI * progress) * (1 - progress / 2);
}

type Wave = { crest: number };

/** 波の頂の位置。波が走り出す前と、走り終えた後は無い。 */
function listWaves(
  bounceStartMs: readonly [number, number],
  elapsedMs: number,
): Wave[] {
  return bounceStartMs.flatMap((startMs, endIndex) => {
    const progress = (elapsedMs - startMs) / WAVE_MS;
    return progress <= 0 || progress >= 1
      ? []
      : [{ crest: endIndex === 0 ? progress : 1 - progress }];
  });
}

function toPath(points: readonly RopeUntanglePoint[]): string {
  return points
    .map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x} ${y}`)
    .join("");
}

export type RippledRope = {
  path: string;
  /** 波の頂に乗って走る光の線。 */
  lightPaths: readonly string[];
};

/** 両端の弾みがロープを走る途中の形。波が無ければ `null`。 */
export function rippleRope(
  curve: RopeCurve,
  bounceStartMs: readonly [number, number],
  elapsedMs: number,
): RippledRope | null {
  const waves = listWaves(bounceStartMs, elapsedMs);
  if (waves.length === 0) {
    return null;
  }
  const direction = getSagDirection(curve);
  const length = getDistance(curve.from, curve.to);
  const waveHeight = Math.min(WAVE_HEIGHT, length * WAVE_HEIGHT_SHARE);
  const reach = Math.min(WAVE_REACH / length, WAVE_REACH_SHARE);
  function locate(position: number): RopeUntanglePoint {
    // すれ違う2つの波を足すと尖るので、高いほうに従わせる。
    const height = Math.max(
      ...waves.map(({ crest }) =>
        Math.exp(-(((position - crest) / reach) ** 2)),
      ),
    );
    // 端は穴に差してあるので、端に近いほど揺れを小さくする。
    const held = Math.sin(Math.PI * position);
    return movePoint(
      getRopeCurvePoint(curve, position),
      direction,
      waveHeight * height * held,
    );
  }
  function trace(start: number, end: number): string {
    const count = Math.max(2, Math.ceil((end - start) * SEGMENT_COUNT));
    return toPath(
      Array.from({ length: count + 1 }, (_, index) =>
        locate(start + ((end - start) * index) / count),
      ),
    );
  }
  return {
    path: trace(0, 1),
    lightPaths: waves.map(({ crest }) =>
      trace(Math.max(0, crest - reach), Math.min(1, crest + reach)),
    ),
  };
}

export const _private = { RIPPLE_START_MS };
