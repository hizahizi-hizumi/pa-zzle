import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import type { BottleRect } from "@/games/water-sort/ui/board/pour/pour-path";
import { getFlowRate } from "@/games/water-sort/ui/board/pour/pour-timing";

/**
 * 注ぐ演出の層の重なり順。プレイ画面の中で、盤面と操作部品より上に、注ぎ先・注ぎ元の順で重ねる。
 * 値はプレイ画面の重なりの中だけで使う。
 */
export const POUR_LAYER_ORDER = {
  destination: 1,
  source: 2,
} as const;

export function getOverlayStyle(rect: BottleRect, zIndex: number) {
  return {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    zIndex,
  };
}

/**
 * 注ぎごとの時計。注ぎ元を動かす Web Animation の進み具合を、注ぎ元の液・流れ・注ぎ先の液が同じ時刻で読む。
 * 止めた・巻き戻したときも、液は試験管と同じ時刻の姿になる。
 */
export type PourClocks = {
  start: (animationId: number, animation: Animation) => void;
  stop: (animationId: number) => void;
  /** 時計がまだ動いていなければ 0。 */
  getElapsedMs: (animationId: number) => number;
};

export function createPourClocks(): PourClocks {
  const animations = new Map<number, Animation>();
  return {
    start(animationId, animation) {
      animations.set(animationId, animation);
    },
    stop(animationId) {
      animations.delete(animationId);
    },
    getElapsedMs(animationId) {
      const currentTime = animations.get(animationId)?.currentTime;
      return typeof currentTime === "number" ? currentTime : 0;
    },
  };
}

/** いちばん太いときの流れの太さ（注ぎ先の幅に対する割合）と、その上限・下限（px）。 */
const STREAM_WIDTH_RATIO = 0.085;
const MIN_STREAM_WIDTH_PX = 2.2;
const MAX_STREAM_WIDTH_PX = 6.5;
/** 出始めと出終わりの細い流れの太さ（いちばん太いときに対する割合）。 */
const THINNEST_STREAM_RATIO = 0.35;

/** いちばん太いときの、口を離れる流れの太さ（px）。 */
export function getMaxStreamWidthPx(animation: PourAnimation): number {
  return Math.min(
    MAX_STREAM_WIDTH_PX,
    Math.max(
      MIN_STREAM_WIDTH_PX,
      animation.destination.rect.width * STREAM_WIDTH_RATIO,
    ),
  );
}

/**
 * `elapsedMs` の時点で口を離れる流れの太さ（px）。注ぐ勢いに合わせて変わる。
 * 液が出終えた後に落ちていく流れは、出終わりの細さのままにする。
 */
export function getStreamWidthPx(
  animation: PourAnimation,
  elapsedMs: number,
): number {
  const { timing } = animation;
  const flowProgress =
    (elapsedMs - timing.touchMs) / (timing.flowEndMs - timing.touchMs);
  const rate = getFlowRate(Math.min(flowProgress, 0.999));
  return (
    getMaxStreamWidthPx(animation) *
    (THINNEST_STREAM_RATIO + (1 - THINNEST_STREAM_RATIO) * rate)
  );
}
