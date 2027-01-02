import {
  getDistance,
  getRopeCurvePoint,
  type RopeCurve,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  getSagDirection,
  movePoint,
} from "@/games/rope-untangle/ui/board/rope-curve";
import { SLIDE_MS } from "@/games/rope-untangle/ui/board/rope-motion";

/** 最後の手の、端が滑る動きと、差す音とほどける音が終わるまで。 */
const RIPPLE_START_MS = SLIDE_MS + 460;
/** 最後に差した穴から、輪の反対側の穴まで弾みが伝わる長さ。 */
const RIPPLE_MS = 640;
/** 弾んだ端から、反対の端までロープを波が走る長さ。 */
const WAVE_MS = 440;
const PEG_BOUNCE_MS = 260;
/** 波が走り終えたロープの明かりが、ほどけた色へ引く長さ。演出の最後に盤を見せる間に引き終える。 */
const LIT_FADE_MS = 360;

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
/** 大きいほど、すれ違う2つの波の、高いほうの形に近づく。 */
const WAVE_BLEND = 2;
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

/** 両端から走る波が、反対の端までのどこまで進んだか。走り出す前は 0、走り終えた後は 1。 */
function getWaveProgresses(
  bounceStartMs: readonly [number, number],
  elapsedMs: number,
): readonly [number, number] {
  const [first, second] = bounceStartMs.map((startMs) =>
    Math.min(1, Math.max(0, (elapsedMs - startMs) / WAVE_MS)),
  );
  return [first!, second!];
}

function isRunning(progress: number): boolean {
  return progress > 0 && progress < 1;
}

/** 波が通り過ぎた範囲。両側から来た波がすれ違うと、1本につながる。 */
function listPassedSections([first, second]: readonly [
  number,
  number,
]): (readonly [start: number, end: number])[] {
  return first + second >= 1
    ? [[0, 1]]
    : (
        [
          [0, first],
          [1 - second, 1],
        ] as const
      ).filter(([start, end]) => end > start);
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
  /** 波が通り過ぎて、明るくなった所。 */
  litPaths: readonly string[];
  /** 明るくなった所の濃さ。走り終えると薄くなり、ほどけた色だけを残す。 */
  litOpacity: number;
};

/** 両端の弾みがロープを走る途中と、走り終えた後の形。波が走り出す前は `null`。 */
export function rippleRope(
  curve: RopeCurve,
  bounceStartMs: readonly [number, number],
  elapsedMs: number,
): RippledRope | null {
  const progresses = getWaveProgresses(bounceStartMs, elapsedMs);
  const passedSections = listPassedSections(progresses);
  if (passedSections.length === 0) {
    return null;
  }
  const wavedMs = elapsedMs - Math.max(...bounceStartMs) - WAVE_MS;
  const litOpacity = Math.min(1, Math.max(0, 1 - wavedMs / LIT_FADE_MS));
  const crests = [progresses[0], 1 - progresses[1]].filter(isRunning);
  const direction = getSagDirection(curve);
  const length = getDistance(curve.from, curve.to);
  const waveHeight = Math.min(WAVE_HEIGHT, length * WAVE_HEIGHT_SHARE);
  const reach = Math.min(WAVE_REACH / length, WAVE_REACH_SHARE);
  function locate(position: number): RopeUntanglePoint {
    // すれ違う2つの波は、足すと高くなりすぎ、高いほうだけを採ると境目で折れるので、間をなめらかにつなぐ。
    const height =
      crests
        .map((crest) => Math.exp(-(((position - crest) / reach) ** 2)))
        .reduce((sum, share) => sum + share ** WAVE_BLEND, 0) **
      (1 / WAVE_BLEND);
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
    lightPaths: crests.map((crest) =>
      trace(Math.max(0, crest - reach), Math.min(1, crest + reach)),
    ),
    litPaths:
      litOpacity === 0
        ? []
        : passedSections.map(([start, end]) => trace(start, end)),
    litOpacity,
  };
}

export const _private = { RIPPLE_START_MS, LIT_FADE_MS };
