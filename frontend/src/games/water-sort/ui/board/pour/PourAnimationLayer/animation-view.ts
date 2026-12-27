import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import type { BottleRect } from "@/games/water-sort/ui/board/pour/pour-path";
import { getFlowRate } from "@/games/water-sort/ui/board/pour/pour-timing";

/** プレイ画面内だけの重なり順。 */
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

/** Web Animation の currentTime を共有し、停止・巻き戻しでも液と試験管を同期する。 */
export type PourClocks = {
  start: (animationId: number, animation: Animation) => void;
  stop: (animationId: number) => void;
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

const STREAM_WIDTH_RATIO = 0.085;
const MIN_STREAM_WIDTH_PX = 2.2;
const MAX_STREAM_WIDTH_PX = 6.5;
const THINNEST_STREAM_RATIO = 0.35;

export function getMaxStreamWidthPx(animation: PourAnimation): number {
  return Math.min(
    MAX_STREAM_WIDTH_PX,
    Math.max(
      MIN_STREAM_WIDTH_PX,
      animation.destination.rect.width * STREAM_WIDTH_RATIO,
    ),
  );
}

export function getStreamWidthPx(
  animation: PourAnimation,
  elapsedMs: number,
): number {
  const { timing } = animation;
  const flowProgress =
    (elapsedMs - timing.touchMs) / (timing.flowEndMs - timing.touchMs);
  // 流出後も落ちている流れを出終わりの細さで維持する。
  const rate = getFlowRate(Math.min(flowProgress, 0.999));
  return (
    getMaxStreamWidthPx(animation) *
    (THINNEST_STREAM_RATIO + (1 - THINNEST_STREAM_RATIO) * rate)
  );
}
