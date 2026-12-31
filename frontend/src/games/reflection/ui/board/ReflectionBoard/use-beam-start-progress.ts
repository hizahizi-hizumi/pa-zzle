import { useState } from "react";

import type { ReflectionLaserView } from "@/games/reflection/play/use-reflection-play";
import { isSameReflectionEntry } from "@/games/reflection/puzzle/laser";
import { getReflectionStepProgress } from "@/games/reflection/ui/board/board-geometry";

function getSharedProgress(
  before: ReflectionLaserView | null,
  after: ReflectionLaserView | null,
): number {
  if (
    before === null ||
    after === null ||
    !isSameReflectionEntry(before.entry, after.entry)
  ) {
    return 0;
  }
  const divergedIndex = after.trace.path.findIndex((step, stepIndex) => {
    const stepBefore = before.trace.path[stepIndex];
    return (
      stepBefore?.cellIndex !== step.cellIndex ||
      stepBefore.entering !== step.entering
    );
  });
  const sharedStepCount =
    divergedIndex === -1 ? after.trace.path.length : divergedIndex;
  return sharedStepCount === 0
    ? 0
    : getReflectionStepProgress(after.trace, sharedStepCount - 1);
}

/** 光路が途中から変わったとき、変わらない所に光を残し、変わった所から先だけを伸ばすための、伸び始める所。`laserKey` は、光路が同じかを見分ける。 */
export function useBeamStartProgress(
  laser: ReflectionLaserView | null,
  laserKey: string | null,
): number {
  const [shown, setShown] = useState({ laser, laserKey, startProgress: 0 });
  if (shown.laserKey === laserKey) {
    return shown.startProgress;
  }
  const startProgress = getSharedProgress(shown.laser, laser);
  setShown({ laser, laserKey, startProgress });
  return startProgress;
}

export const _private = { getSharedProgress };
