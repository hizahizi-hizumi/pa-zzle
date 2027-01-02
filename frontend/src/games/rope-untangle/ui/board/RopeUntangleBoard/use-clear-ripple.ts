import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CLEAR_MOTION_MS } from "@/games/rope-untangle/ui/board/clear/clear-ripple";
import { useFrameClock } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-frame-clock";
import { prefersReducedMotion } from "@/lib/motion";

const CLEAR_HOLD_MS = 600;
/** 動きを減らす設定でも、全部ほどけた盤を見渡す時間を確保する。 */
const CLEAR_REDUCED_MOTION_HOLD_MS = 1_200;
/** 最後の手を続けて押した2回目で、始まったばかりの演出を飛ばさない。 */
const SKIP_GUARD_MS = 400;

type StartedRipple = { originHole: number; startedAt: number };

export type ClearRipple = { originHole: number; elapsedMs: number };

/** クリア演出の、始まってからの時間を進める。 */
export function useClearRipple(
  clearing: boolean,
  originHoleRef: RefObject<number>,
  onComplete: () => void,
): {
  ripple: ClearRipple | null;
  skip: () => boolean;
} {
  const [ripple, setRipple] = useState<StartedRipple | null>(null);
  const timerRef = useRef(0);
  const now = useFrameClock(ripple !== null);
  const complete = useEffectEvent(onComplete);

  useEffect(() => {
    if (!clearing) {
      return;
    }
    timerRef.current = window.setTimeout(
      () => complete(),
      prefersReducedMotion()
        ? CLEAR_REDUCED_MOTION_HOLD_MS
        : CLEAR_MOTION_MS + CLEAR_HOLD_MS,
    );
    return () => window.clearTimeout(timerRef.current);
  }, [clearing]);

  useLayoutEffect(() => {
    if (!clearing || prefersReducedMotion()) {
      return;
    }
    setRipple({
      originHole: originHoleRef.current,
      startedAt: performance.now(),
    });
    return () => setRipple(null);
  }, [clearing, originHoleRef]);

  /** 全部ほどけて落ち着いた姿まで飛ばし、飛ばしたかを返す。その姿を見せる時間は残す。 */
  function skip(): boolean {
    if (ripple === null) {
      return false;
    }
    const elapsedMs = performance.now() - ripple.startedAt;
    if (elapsedMs < SKIP_GUARD_MS || elapsedMs >= CLEAR_MOTION_MS) {
      return false;
    }
    setRipple(null);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(onComplete, CLEAR_HOLD_MS);
    return true;
  }

  return {
    ripple:
      ripple === null
        ? null
        : {
            originHole: ripple.originHole,
            elapsedMs: Math.max(0, now - ripple.startedAt),
          },
    skip,
  };
}

export const _private = {
  CLEAR_HOLD_MS,
  CLEAR_REDUCED_MOTION_HOLD_MS,
  SKIP_GUARD_MS,
};
