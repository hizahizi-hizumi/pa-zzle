import { type ReactNode, useEffect, useState } from "react";

import { prefersReducedMotion } from "@/lib/motion";

type HitofudePuzzleTutorialRewindProps = {
  /** 巻き戻すゴールの道。始点から始まる。 */
  path: readonly number[];
  active: boolean;
  onComplete: () => void;
  children: (path: readonly number[] | null) => ReactNode;
};

/** 1マス縮めるごとの間隔。全体が名前を上部へ移す動きより短い間に収まるようにする。 */
const REWIND_STEP_MS = 45;
const REWIND_SETTLE_MS = 200;

function getShorteningDelayMs(index: number): number {
  return REWIND_SETTLE_MS + index * REWIND_STEP_MS;
}

function getRewindDurationMs(pathLength: number): number {
  const lastShorteningIndex = pathLength - 2;
  return getShorteningDelayMs(lastShorteningIndex) + REWIND_SETTLE_MS;
}

/** 導入で、ゴールの道を終点から始点まで1マスずつ巻き戻し、始めの盤面へ移す。 */
export function HitofudePuzzleTutorialRewind({
  path,
  active,
  onComplete,
  children,
}: HitofudePuzzleTutorialRewindProps) {
  const [length, setLength] = useState(path.length);

  useEffect(() => {
    if (!active) {
      return;
    }
    if (prefersReducedMotion()) {
      onComplete();
      return;
    }

    const shortenings = Array.from(
      { length: path.length - 1 },
      (_, index) => path.length - 1 - index,
    );
    const timers = [
      ...shortenings.map((nextLength, index) =>
        window.setTimeout(
          () => setLength(nextLength),
          getShorteningDelayMs(index),
        ),
      ),
      window.setTimeout(onComplete, getRewindDurationMs(path.length)),
    ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
      setLength(path.length);
    };
  }, [active, onComplete, path.length]);

  return children(active ? path.slice(0, length) : null);
}

export const _private = { getRewindDurationMs };
