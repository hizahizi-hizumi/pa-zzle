import {
  assertPackingPuzzleProblem,
  type PackingPuzzleProblem,
} from "@/games/packing-puzzle/problem/problem";
import {
  createInitialPackingPuzzleState,
  isInitialPackingPuzzleState,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/**
 * - `placeCount`: ピースを枠に置いた回数。枠の中で動かした回数も含む。
 * - `returnCount`: 置いたピースを1つずつ手元へ戻した回数。盤面を戻すで戻ったピースは含まない。
 */
export type PackingPuzzleSession = GameSession<
  PackingPuzzleProblem,
  PackingPuzzleState
> & {
  placeCount: number;
  returnCount: number;
  restartCount: number;
};

export type PackingPuzzleSessionResult = {
  elapsedMs: number;
  placeCount: number;
  returnCount: number;
  restartCount: number;
};

export function createPackingPuzzleSession(
  problem: PackingPuzzleProblem,
  startedAt: number,
): PackingPuzzleSession {
  assertPackingPuzzleProblem(problem);
  return {
    status: "playing",
    problem,
    puzzleState: createInitialPackingPuzzleState(problem),
    startedAt,
    clearedAt: null,
    placeCount: 0,
    returnCount: 0,
    restartCount: 0,
  };
}

function applyPieceChange(
  session: PackingPuzzleSession,
  pieceIndex: number,
  puzzleState: PackingPuzzleState,
  operatedAt: number,
): PackingPuzzleSession {
  if (session.status !== "playing" || puzzleState === session.puzzleState) {
    return session;
  }

  const previousPosition = session.puzzleState[pieceIndex]?.position ?? null;
  const position = puzzleState[pieceIndex]?.position ?? null;
  const next = {
    ...session,
    puzzleState,
    placeCount: session.placeCount + (position === null ? 0 : 1),
    returnCount:
      session.returnCount +
      (previousPosition !== null && position === null ? 1 : 0),
  };
  return isPackingPuzzleSolved(session.problem, puzzleState)
    ? { ...next, status: "cleared", clearedAt: operatedAt }
    : next;
}

export function tapPackingPuzzleSessionPiece(
  session: PackingPuzzleSession,
  pieceIndex: number,
  operatedAt: number,
): PackingPuzzleSession {
  return applyPieceChange(
    session,
    pieceIndex,
    tapPackingPuzzlePiece(session.problem, session.puzzleState, pieceIndex),
    operatedAt,
  );
}

export function dropPackingPuzzleSessionPiece(
  session: PackingPuzzleSession,
  pieceIndex: number,
  position: PackingPuzzleCell | null,
  operatedAt: number,
): PackingPuzzleSession {
  return applyPieceChange(
    session,
    pieceIndex,
    dropPackingPuzzlePiece(
      session.problem,
      session.puzzleState,
      pieceIndex,
      position,
    ),
    operatedAt,
  );
}

export function canRestartPackingPuzzleSession(
  session: PackingPuzzleSession,
): boolean {
  return (
    session.status === "playing" &&
    !isInitialPackingPuzzleState(session.puzzleState)
  );
}

export function restartPackingPuzzleSession(
  session: PackingPuzzleSession,
): PackingPuzzleSession {
  return canRestartPackingPuzzleSession(session)
    ? {
        ...session,
        puzzleState: createInitialPackingPuzzleState(session.problem),
        restartCount: session.restartCount + 1,
      }
    : session;
}

export function getPackingPuzzleSessionResult(
  session: PackingPuzzleSession,
): PackingPuzzleSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        placeCount: session.placeCount,
        returnCount: session.returnCount,
        restartCount: session.restartCount,
      };
}
