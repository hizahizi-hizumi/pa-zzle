import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import type { WadoKaichinProblem } from "@/games/wado-kaichin/problem/problem";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
} from "@/games/wado-kaichin/puzzle/rules";

export type WadoKaichinState = {
  /** 真ん中の穴に入れた漢字。 */
  center: string | null;
};

export type WadoKaichinSession = GameSession<
  WadoKaichinProblem,
  WadoKaichinState
> & {
  /** 入れたが、4つの熟語がそろわなかった漢字。入れ直した漢字は1つにまとめる。 */
  mismatchedKanji: readonly string[];
};

export type WadoKaichinSessionResult = {
  elapsedMs: number;
  mismatchedKanjiCount: number;
};

export function createWadoKaichinSession(
  problem: WadoKaichinProblem,
  startedAt: number,
): WadoKaichinSession {
  return {
    status: "playing",
    problem,
    puzzleState: { center: null },
    startedAt,
    clearedAt: null,
    mismatchedKanji: [],
  };
}

export function placeWadoKaichinSessionKanji(
  session: WadoKaichinSession,
  kanji: string,
  dictionary: WadoKaichinDictionary,
  placedAt: number,
): WadoKaichinSession {
  const { status, problem, puzzleState, mismatchedKanji } = session;
  if (status !== "playing" || kanji === puzzleState.center) {
    return session;
  }

  const placed = { ...session, puzzleState: { center: kanji } };
  const matchedPlaces = listWadoKaichinMatchedPlaces(
    problem.surroundings,
    kanji,
    dictionary,
  );
  if (isWadoKaichinSolved(matchedPlaces)) {
    return { ...placed, status: "cleared", clearedAt: placedAt };
  }
  return mismatchedKanji.includes(kanji)
    ? placed
    : { ...placed, mismatchedKanji: [...mismatchedKanji, kanji] };
}

export function getWadoKaichinSessionResult(
  session: WadoKaichinSession,
): WadoKaichinSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : { elapsedMs, mismatchedKanjiCount: session.mismatchedKanji.length };
}
