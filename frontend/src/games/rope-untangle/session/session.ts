import {
  assertRopeUntangleProblem,
  type RopeUntangleProblem,
} from "@/games/rope-untangle/problem/problem";
import type { RopeUntangleRopes } from "@/games/rope-untangle/puzzle/board";
import {
  isRopeUntangleCleared,
  isSameRopeArrangement,
} from "@/games/rope-untangle/puzzle/rules";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type RopeUntangleSession = GameSession<
  RopeUntangleProblem,
  RopeUntangleRopes
> & {
  /** 待ったで戻れる、各手の前のロープ。古い順。盤面を戻すと空になる。 */
  history: readonly RopeUntangleRopes[];
  /** 動かした手の数。待ったで取り消した手と、盤面を戻す前の手も含む。 */
  moveCount: number;
  undoCount: number;
  restartCount: number;
};

export type RopeUntangleSessionResult = {
  elapsedMs: number;
  /** 動かした手の数。待ったで取り消した手と、盤面を戻す前の手も含む。 */
  moveCount: number;
  /** 完成した盤までの手の数。取り消した手と、盤面を戻す前の手を含まない。 */
  completionMoveCount: number;
  undoCount: number;
  restartCount: number;
};

export function createRopeUntangleSession(
  problem: RopeUntangleProblem,
  startedAt: number,
): RopeUntangleSession {
  assertRopeUntangleProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: problem.initialRopes,
    history: [],
    startedAt,
    clearedAt: null,
    moveCount: 0,
    undoCount: 0,
    restartCount: 0,
  };
}

export function moveRopeUntangleSessionEnd(
  session: RopeUntangleSession,
  fromHole: number,
  toHole: number,
  movedAt: number,
): RopeUntangleSession {
  if (session.status !== "playing") {
    return session;
  }

  const ropes = moveRopeEnd(
    session.problem.board,
    session.puzzleState,
    fromHole,
    toHole,
  );
  if (ropes === null) {
    return session;
  }

  const moved: RopeUntangleSession = {
    ...session,
    puzzleState: ropes,
    history: [...session.history, session.puzzleState],
    moveCount: session.moveCount + 1,
  };
  return isRopeUntangleCleared(ropes)
    ? { ...moved, status: "cleared", clearedAt: movedAt }
    : moved;
}

export function canUndoRopeUntangleSession({
  status,
  history,
}: RopeUntangleSession): boolean {
  return status === "playing" && history.length > 0;
}

export function undoRopeUntangleSession(
  session: RopeUntangleSession,
): RopeUntangleSession {
  return canUndoRopeUntangleSession(session)
    ? {
        ...session,
        puzzleState: session.history.at(-1)!,
        history: session.history.slice(0, -1),
        undoCount: session.undoCount + 1,
      }
    : session;
}

export function canRestartRopeUntangleSession({
  status,
  problem,
  puzzleState,
}: RopeUntangleSession): boolean {
  return (
    status === "playing" &&
    !isSameRopeArrangement(puzzleState, problem.initialRopes)
  );
}

export function restartRopeUntangleSession(
  session: RopeUntangleSession,
): RopeUntangleSession {
  return canRestartRopeUntangleSession(session)
    ? {
        ...session,
        puzzleState: session.problem.initialRopes,
        history: [],
        restartCount: session.restartCount + 1,
      }
    : session;
}

export function getRopeUntangleSessionResult(
  session: RopeUntangleSession,
): RopeUntangleSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        moveCount: session.moveCount,
        completionMoveCount: session.history.length,
        undoCount: session.undoCount,
        restartCount: session.restartCount,
      };
}
