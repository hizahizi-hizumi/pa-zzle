import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useEffect } from "react";
import { pauseSavedPlay } from "@/games/play-state-persistence";

export function usePlayClockPause(
  gameId: string,
  pausedProblemId: ProblemId | null,
): void {
  useEffect(
    () =>
      pausedProblemId === null
        ? undefined
        : pauseSavedPlay(gameId, pausedProblemId),
    [gameId, pausedProblemId],
  );
}
