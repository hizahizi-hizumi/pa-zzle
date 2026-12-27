import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import type { HakoiriMusumeSession } from "@/games/hakoiri-musume/session/session";
import { getSessionElapsedMs } from "@/games/session";

/** クリアの評価にだけ使う最短手数は保存しない。 */
export function createHakoiriMusumePlayAttemptProgress(
  session: HakoiriMusumeSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    moveCount: session.moveCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
