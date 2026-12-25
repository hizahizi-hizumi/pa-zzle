import { useEffect } from "react";
import { pauseSavedPlay } from "@/games/play-state-persistence";
import type { ProblemId } from "@/games/problem-id";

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
