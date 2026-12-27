import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import {
  getKotobaAteSessionElapsedMs,
  type KotobaAteSession,
} from "@/games/kotoba-ate/session/session";

export function createKotobaAtePlayAttemptProgress(
  session: KotobaAteSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getKotobaAteSessionElapsedMs(session, abandonedAt),
    guessCount: session.puzzleState.guesses.length,
  } satisfies PlayAttemptProgress;
}
