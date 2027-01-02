import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";
import {
  assertTsumeReversiProblem,
  type TsumeReversiProblem,
} from "@/games/tsume-reversi/problem/problem";
import {
  getTsumeReversiOccupiedCells,
  type TsumeReversiBoard,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import { formatTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { countTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";
import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";
import {
  applyTsumeReversiMove,
  findTsumeReversiMove,
  getNextTsumeReversiSide,
  isTsumeReversiAllBlack,
  type TsumeReversiMove,
} from "@/games/tsume-reversi/puzzle/rules";

export type TsumeReversiPlacement = TsumeReversiMove & {
  side: TsumeReversiSide;
};

/** 黒が打つ前の姿。待ったで戻す先になる。 */
export type TsumeReversiHistoryEntry = {
  board: TsumeReversiBoard;
  lastPlacement: TsumeReversiPlacement | null;
};

export type TsumeReversiBlackTurn = {
  boardBefore: TsumeReversiBoard;
  cellIndex: number;
};

export type TsumeReversiSessionPhase = TsumeReversiSide | "stuck" | "cleared";

/** `puzzleState` は、今の盤。どちらの番かは、今の盤と最後に打った側から決まる。 */
export type TsumeReversiSession = GameSession<
  TsumeReversiProblem,
  TsumeReversiBoard
> & {
  lastPlacement: TsumeReversiPlacement | null;
  history: readonly TsumeReversiHistoryEntry[];
  /**
   * 黒が打った全部の手。待ったと盤面を戻すで戻した手も残す。ただし、白が打ち返すのを見ないうちに戻した最後の手は、
   * 打ち返しを試して確かめたのではなく、押し間違いの直しとみなして残さない。
   * はずれの手かどうかは、解き終えるまで遊ぶ人に伝えないので、判定の結果は持たず、解き終えてからこの並びで求める。
   */
  blackTurns: readonly TsumeReversiBlackTurn[];
  undoCount: number;
  restartCount: number;
};

export type TsumeReversiSessionResult = {
  elapsedMs: number;
  /** 全部黒にできた盤を、白の打ち返しによってはできなくなる盤に変えた手の数。同じ盤で同じ手を打ち直しても、1つの読み違いなので1回と数える。 */
  wrongMoveCount: number;
  undoCount: number;
  restartCount: number;
};

export function createTsumeReversiSession(
  problem: TsumeReversiProblem,
  startedAt: number,
): TsumeReversiSession {
  assertTsumeReversiProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: problem.initialBoard,
    startedAt,
    clearedAt: null,
    lastPlacement: null,
    history: [],
    blackTurns: [],
    undoCount: 0,
    restartCount: 0,
  };
}

export function createTsumeReversiHistoryEntry({
  puzzleState,
  lastPlacement,
}: TsumeReversiSession): TsumeReversiHistoryEntry {
  return { board: puzzleState, lastPlacement };
}

/** `stuck` は、白が残ったまま、黒も白も打てない。 */
export function getTsumeReversiSessionPhase({
  status,
  puzzleState,
  lastPlacement,
}: TsumeReversiSession): TsumeReversiSessionPhase {
  if (status === "cleared") return "cleared";
  if (lastPlacement === null) return "black";
  return getNextTsumeReversiSide(puzzleState, lastPlacement.side) ?? "stuck";
}

/** 直前に、打てる所が無くて休みになった側。休みが無ければ null。 */
export function getTsumeReversiPassedSide(
  session: TsumeReversiSession,
): TsumeReversiSide | null {
  const phase = getTsumeReversiSessionPhase(session);
  if (session.lastPlacement?.side !== phase) return null;
  return phase === "black" ? "white" : "black";
}

/** 最後に黒が打ってから休みになった側。黒の休みは、その後に白が続けて打っても残る。 */
export function findLastPassedTsumeReversiSide(
  session: TsumeReversiSession,
): TsumeReversiSide | null {
  const { puzzleState, history, lastPlacement } = session;
  const turnStart = history.at(-1);
  if (turnStart === undefined || lastPlacement?.side === "black") {
    return getTsumeReversiPassedSide(session);
  }
  const placedCount =
    countTsumeReversiCells(getTsumeReversiOccupiedCells(puzzleState)) -
    countTsumeReversiCells(getTsumeReversiOccupiedCells(turnStart.board));
  // 黒の1手の後に白が2手続けて打つのは、間の黒が休みのときだけ。
  return placedCount > 2 ? "black" : getTsumeReversiPassedSide(session);
}

export function placeTsumeReversiSessionStone(
  session: TsumeReversiSession,
  cellIndex: number,
  placedAt: number,
): TsumeReversiSession {
  if (getTsumeReversiSessionPhase(session) !== "black") return session;

  const boardBefore = session.puzzleState;
  const move = findTsumeReversiMove(boardBefore, "black", cellIndex);
  if (move === null) return session;

  const board = applyTsumeReversiMove(boardBefore, "black", move);
  const placed: TsumeReversiSession = {
    ...session,
    puzzleState: board,
    lastPlacement: { ...move, side: "black" },
    history: [...session.history, createTsumeReversiHistoryEntry(session)],
    blackTurns: [...session.blackTurns, { boardBefore, cellIndex }],
  };
  return isTsumeReversiAllBlack(board)
    ? { ...placed, status: "cleared", clearedAt: placedAt }
    : placed;
}

export function playTsumeReversiSessionWhiteMove(
  session: TsumeReversiSession,
): TsumeReversiSession {
  if (getTsumeReversiSessionPhase(session) !== "white") return session;

  const move = new TsumeReversiClearSearch().findWhiteReply(
    session.puzzleState,
  );
  return move === null
    ? session
    : {
        ...session,
        puzzleState: applyTsumeReversiMove(session.puzzleState, "white", move),
        lastPlacement: { ...move, side: "white" },
      };
}

export function canUndoTsumeReversiSession({
  status,
  history,
}: TsumeReversiSession): boolean {
  return status === "playing" && history.length > 0;
}

function listBlackTurnsKeptOnRewind(
  session: TsumeReversiSession,
): readonly TsumeReversiBlackTurn[] {
  const awaitsFirstReply =
    getTsumeReversiSessionPhase(session) === "white" &&
    session.lastPlacement?.side === "black";
  return awaitsFirstReply
    ? session.blackTurns.slice(0, -1)
    : session.blackTurns;
}

/** 黒の1手と、その後に白が打った手をまとめて戻す。 */
export function undoTsumeReversiSession(
  session: TsumeReversiSession,
): TsumeReversiSession {
  const restored = session.history.at(-1);
  return canUndoTsumeReversiSession(session) && restored !== undefined
    ? {
        ...session,
        puzzleState: restored.board,
        lastPlacement: restored.lastPlacement,
        history: session.history.slice(0, -1),
        blackTurns: listBlackTurnsKeptOnRewind(session),
        undoCount: session.undoCount + 1,
      }
    : session;
}

export function canRestartTsumeReversiSession(
  session: TsumeReversiSession,
): boolean {
  return canUndoTsumeReversiSession(session);
}

export function restartTsumeReversiSession(
  session: TsumeReversiSession,
): TsumeReversiSession {
  return canRestartTsumeReversiSession(session)
    ? {
        ...session,
        puzzleState: session.problem.initialBoard,
        lastPlacement: null,
        history: [],
        blackTurns: listBlackTurnsKeptOnRewind(session),
        restartCount: session.restartCount + 1,
      }
    : session;
}

function countWrongMoves(blackTurns: readonly TsumeReversiBlackTurn[]): number {
  const search = new TsumeReversiClearSearch();
  const turnsByDecision = new Map(
    blackTurns.map((turn) => [
      `${formatTsumeReversiBoard(turn.boardBefore)}:${turn.cellIndex}`,
      turn,
    ]),
  );
  return [...turnsByDecision.values()].filter(({ boardBefore, cellIndex }) => {
    const move = findTsumeReversiMove(boardBefore, "black", cellIndex);
    return (
      move !== null &&
      search.canBlackClear(boardBefore, "black") &&
      !search.canBlackClear(
        applyTsumeReversiMove(boardBefore, "black", move),
        "white",
      )
    );
  }).length;
}

export function getTsumeReversiSessionResult(
  session: TsumeReversiSession,
): TsumeReversiSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        wrongMoveCount: countWrongMoves(session.blackTurns),
        undoCount: session.undoCount,
        restartCount: session.restartCount,
      };
}
