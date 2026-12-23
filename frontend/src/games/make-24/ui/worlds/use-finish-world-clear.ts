import { useEffect, useEffectEvent } from "react";

import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";

export const WORLD_CLEAR_MS = 2_200;
export const WORLD_REDUCED_MOTION_CLEAR_MS = 1_400;

/** クリア演出の長さだけ待って、結果へ進める。 */
export function useFinishWorldClear(
  {
    clearing,
    reducedMotion,
    onClearComplete,
  }: Pick<Make24WorldProps, "clearing" | "reducedMotion" | "onClearComplete">,
  durationMs: number = WORLD_CLEAR_MS,
): void {
  const finish = useEffectEvent(onClearComplete);
  useEffect(() => {
    if (!clearing) {
      return;
    }
    const timer = window.setTimeout(
      () => finish(),
      reducedMotion ? WORLD_REDUCED_MOTION_CLEAR_MS : durationMs,
    );
    return () => window.clearTimeout(timer);
  }, [clearing, reducedMotion, durationMs]);
}
