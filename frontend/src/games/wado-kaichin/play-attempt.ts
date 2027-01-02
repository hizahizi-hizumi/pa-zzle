import type { PlayAttemptProgress } from "@pa-zzle/shared/records/play-attempt";
import { getSessionElapsedMs } from "@/games/session";
import type { WadoKaichinSession } from "@/games/wado-kaichin/session/session";

export function createWadoKaichinPlayAttemptProgress(
  session: WadoKaichinSession,
  abandonedAt: number,
) {
  return {
    elapsedMs: getSessionElapsedMs(session, abandonedAt),
    mismatchedKanjiCount: session.mismatchedKanji.length,
  } satisfies PlayAttemptProgress;
}
