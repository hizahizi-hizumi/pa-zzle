import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import type { BottleRect } from "@/games/water-sort/ui/board/pour/pour-path";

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

/** 次の操作で使われた注ぎが、残りを終えるまで。 */
const HURRY_MS = 160;

/** 注ぎ元で減る液と注ぎ先で増える液が、停止・巻き戻しでもずれないよう、Web Animation の currentTime を共有する。 */
export type PourClocks = {
  start: (animationId: number, animation: Animation) => void;
  stop: (animationId: number) => void;
  hurry: (animationId: number) => void;
  getElapsedMs: (animationId: number) => number;
};

export function createPourClocks(): PourClocks {
  const animations = new Map<number, Animation>();
  const hurriedIds = new Set<number>();
  function getElapsedMs(animationId: number): number {
    const currentTime = animations.get(animationId)?.currentTime;
    return typeof currentTime === "number" ? currentTime : 0;
  }
  function getDurationMs(animationId: number): number {
    const duration = animations.get(animationId)?.effect?.getTiming().duration;
    return typeof duration === "number" ? duration : 0;
  }
  return {
    start(animationId, animation) {
      animations.set(animationId, animation);
    },
    stop(animationId) {
      animations.delete(animationId);
      hurriedIds.delete(animationId);
    },
    hurry(animationId) {
      const animation = animations.get(animationId);
      if (!animation || hurriedIds.has(animationId)) {
        return;
      }
      const elapsedMs = getElapsedMs(animationId);
      hurriedIds.add(animationId);
      animation.playbackRate = Math.max(
        1,
        (getDurationMs(animationId) - elapsedMs) / HURRY_MS,
      );
    },
    getElapsedMs,
  };
}

/** 同じ注ぎ先へのほかの注ぎを待っている、終わった注ぎの時刻は、終わりのままにする。 */
export function createElapsedReader(
  animations: readonly PourAnimation[],
  clocks: PourClocks,
): (animationId: number) => number {
  const finished = new Map(
    animations
      .filter((animation) => animation.finished)
      .map(({ id, timing }) => [id, timing.durationMs]),
  );
  return (animationId) =>
    finished.get(animationId) ?? clocks.getElapsedMs(animationId);
}
