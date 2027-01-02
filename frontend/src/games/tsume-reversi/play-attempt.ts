import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { TsumeReversiSession } from "@/games/tsume-reversi/session/session";

// 途中で離れた問題は後で解き直せるので、はずれの手の数は残さない。
export function createTsumeReversiPlayAttemptProgress(
  session: TsumeReversiSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    blackTurnCount: session.blackTurns.length,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  } satisfies PlayAttemptProgress;
}
