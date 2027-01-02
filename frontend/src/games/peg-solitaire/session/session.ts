import {
  assertPegSolitaireProblem,
  type PegSolitaireProblem,
} from "@/games/peg-solitaire/problem/problem";
import type { PegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import {
  findPegSolitaireJump,
  isPegSolitaireCleared,
  type PegSolitaireJump,
} from "@/games/peg-solitaire/puzzle/rules";
import {
  applyPegSolitaireJump,
  revertPegSolitaireJump,
} from "@/games/peg-solitaire/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** `puzzleState` は、今のペグの並び。 */
export type PegSolitaireSession = GameSession<
  PegSolitaireProblem,
  PegSolitairePegs
> & {
  history: readonly PegSolitaireJump[];
  undoCount: number;
  restartCount: number;
  /** 待ったで取り消した手と、盤面を戻してなくなった手の合計。 */
  retractedJumpCount: number;
};

export type PegSolitaireSessionResult = {
  elapsedMs: number;
  undoCount: number;
  restartCount: number;
  retractedJumpCount: number;
};

export function createPegSolitaireSession(
  problem: PegSolitaireProblem,
  startedAt: number,
): PegSolitaireSession {
  assertPegSolitaireProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: problem.initialPegs,
    history: [],
    startedAt,
    clearedAt: null,
    undoCount: 0,
    restartCount: 0,
    retractedJumpCount: 0,
  };
}

export function jumpPegSolitaireSession(
  session: PegSolitaireSession,
  { from, to }: Pick<PegSolitaireJump, "from" | "to">,
  jumpedAt: number,
): PegSolitaireSession {
  if (session.status !== "playing") {
    return session;
  }
  const { board } = session.problem;
  const jump = findPegSolitaireJump(board, session.puzzleState, from, to);
  if (jump === null) {
    return session;
  }

  const pegs = applyPegSolitaireJump(session.puzzleState, jump);
  const cleared = isPegSolitaireCleared(pegs);
  return {
    ...session,
    status: cleared ? "cleared" : "playing",
    puzzleState: pegs,
    history: [...session.history, jump],
    clearedAt: cleared ? jumpedAt : null,
  };
}

function hasRetractableJump({ status, history }: PegSolitaireSession): boolean {
  return status === "playing" && history.length > 0;
}

export function canUndoPegSolitaireSession(
  session: PegSolitaireSession,
): boolean {
  return hasRetractableJump(session);
}

/** 1手跳ぶごとにペグが減るので、跳んだ手が残っていれば、始めの並びと必ず違う。 */
export function canRestartPegSolitaireSession(
  session: PegSolitaireSession,
): boolean {
  return hasRetractableJump(session);
}

export function undoPegSolitaireSession(
  session: PegSolitaireSession,
): PegSolitaireSession {
  const lastJump = session.history.at(-1);
  return canUndoPegSolitaireSession(session) && lastJump !== undefined
    ? {
        ...session,
        puzzleState: revertPegSolitaireJump(session.puzzleState, lastJump),
        history: session.history.slice(0, -1),
        undoCount: session.undoCount + 1,
        retractedJumpCount: session.retractedJumpCount + 1,
      }
    : session;
}

export function restartPegSolitaireSession(
  session: PegSolitaireSession,
): PegSolitaireSession {
  return canRestartPegSolitaireSession(session)
    ? {
        ...session,
        puzzleState: session.problem.initialPegs,
        history: [],
        restartCount: session.restartCount + 1,
        retractedJumpCount: session.retractedJumpCount + session.history.length,
      }
    : session;
}

export function getPegSolitaireSessionResult(
  session: PegSolitaireSession,
): PegSolitaireSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }
  const { undoCount, restartCount, retractedJumpCount } = session;
  return { elapsedMs, undoCount, restartCount, retractedJumpCount };
}
