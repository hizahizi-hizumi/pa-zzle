import {
  assertMagicSquareProblem,
  type MagicSquareProblem,
} from "@/games/magic-square/problem/problem";
import { isMagicSquareCellIndex } from "@/games/magic-square/puzzle/board";
import {
  changesMagicSquareLineVerdict,
  enterMagicSquareValue,
  isMagicSquareGivenCell,
  isMagicSquareSolved,
  listMagicSquareMemoValueStates,
  listMagicSquareValueStates,
  type MagicSquareValueState,
  toggleMagicSquareMemo,
} from "@/games/magic-square/puzzle/rules";
import {
  createMagicSquareInitialState,
  isSameMagicSquareState,
  type MagicSquareState,
} from "@/games/magic-square/puzzle/state";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type MagicSquareInputMode = "value" | "memo";

type MagicSquareSessionHistoryEntry = {
  puzzleState: MagicSquareState;
  cellIndex: number;
};

/**
 * ほかのマスを選ばずに同じマスを変え続けている間の記録。`quietValues` は、その間にそのマスに入った数（置いた数と、待ったで戻った数）
 * のうち、その数でそのマスを通る列の端の数の見え方が変わらなかった数（`changesMagicSquareLineVerdict`）。
 * 同じマスを変えている間はほかのマスが変わらないので、同じ数ならいつ入っても同じになる。
 */
type MagicSquareEditingCell = {
  cellIndex: number;
  quietValues: readonly number[];
};

export type MagicSquareSession = GameSession<
  MagicSquareProblem,
  MagicSquareState
> & {
  selectedCellIndex: number | null;
  history: readonly MagicSquareSessionHistoryEntry[];
  correctionCount: number;
  editingCell: MagicSquareEditingCell | null;
  undoCount: number;
  restartCount: number;
};

export type MagicSquareSessionResult = {
  elapsedMs: number;
  correctionCount: number;
  undoCount: number;
  restartCount: number;
};

function beginEditingCell(
  editingCell: MagicSquareEditingCell | null,
  cellIndex: number,
): MagicSquareEditingCell {
  return editingCell?.cellIndex === cellIndex
    ? editingCell
    : { cellIndex, quietValues: [] };
}

/**
 * そのマスの盤面を `puzzleState` に替える。外れた置いた数を置き直しに数え（変えている間に入って列の見え方を変えなかった数を除く）、
 * 入った数が列の見え方を変えなかったなら、変えている間に入った数として覚える。
 */
function changeCell(
  session: MagicSquareSession,
  cellIndex: number,
  puzzleState: MagicSquareState,
): MagicSquareSession {
  const editingCell = beginEditingCell(session.editingCell, cellIndex);
  const departed = session.puzzleState.cells[cellIndex] ?? null;
  const entered = puzzleState.cells[cellIndex] ?? null;
  if (departed === entered) {
    return { ...session, puzzleState, editingCell };
  }
  const counted =
    departed !== null && !editingCell.quietValues.includes(departed) ? 1 : 0;
  const quiet =
    entered !== null &&
    !editingCell.quietValues.includes(entered) &&
    !changesMagicSquareLineVerdict(puzzleState, cellIndex);
  return {
    ...session,
    puzzleState,
    correctionCount: session.correctionCount + counted,
    editingCell: quiet
      ? { cellIndex, quietValues: [...editingCell.quietValues, entered] }
      : editingCell,
  };
}

function editCell(
  session: MagicSquareSession,
  cellIndex: number,
  puzzleState: MagicSquareState,
  editedAt: number,
): MagicSquareSession {
  if (puzzleState === session.puzzleState) {
    return session;
  }
  const edited = changeCell(
    {
      ...session,
      history: [
        ...session.history,
        { puzzleState: session.puzzleState, cellIndex },
      ],
    },
    cellIndex,
    puzzleState,
  );
  if (!isMagicSquareSolved(puzzleState)) {
    return edited;
  }
  return {
    ...edited,
    status: "cleared",
    clearedAt: editedAt,
    selectedCellIndex: null,
    editingCell: null,
  };
}

export function createMagicSquareSession(
  problem: MagicSquareProblem,
  startedAt: number,
): MagicSquareSession {
  assertMagicSquareProblem(problem);

  return {
    status: "playing",
    problem,
    puzzleState: createMagicSquareInitialState(problem.givens),
    startedAt,
    clearedAt: null,
    selectedCellIndex: null,
    history: [],
    correctionCount: 0,
    editingCell: null,
    undoCount: 0,
    restartCount: 0,
  };
}

export function selectMagicSquareSessionCell(
  session: MagicSquareSession,
  cellIndex: number,
): MagicSquareSession {
  if (
    session.status !== "playing" ||
    !isMagicSquareCellIndex(session.problem.givens.size, cellIndex) ||
    session.selectedCellIndex === cellIndex
  ) {
    return session;
  }
  return {
    ...session,
    selectedCellIndex: cellIndex,
    editingCell:
      session.editingCell?.cellIndex === cellIndex ? session.editingCell : null,
  };
}

export function deselectMagicSquareSessionCell(
  session: MagicSquareSession,
): MagicSquareSession {
  return session.selectedCellIndex === null
    ? session
    : { ...session, selectedCellIndex: null, editingCell: null };
}

export function enterMagicSquareSessionValue(
  session: MagicSquareSession,
  value: number,
  enteredAt: number,
): MagicSquareSession {
  const { selectedCellIndex: cellIndex, problem, puzzleState } = session;
  if (session.status !== "playing" || cellIndex === null) {
    return session;
  }
  return editCell(
    session,
    cellIndex,
    enterMagicSquareValue(problem.givens, puzzleState, cellIndex, value),
    enteredAt,
  );
}

export function toggleMagicSquareSessionMemo(
  session: MagicSquareSession,
  value: number,
  editedAt: number,
): MagicSquareSession {
  const { selectedCellIndex: cellIndex, problem, puzzleState } = session;
  if (session.status !== "playing" || cellIndex === null) {
    return session;
  }
  return editCell(
    session,
    cellIndex,
    toggleMagicSquareMemo(problem.givens, puzzleState, cellIndex, value),
    editedAt,
  );
}

export type MagicSquareInputType =
  | "placed"
  | "removed"
  | "memo-written"
  | "memo-erased"
  | "rejected";

function describeAcceptedInput(
  inputMode: MagicSquareInputMode,
  session: MagicSquareSession,
  cellIndex: number,
  value: number,
): Exclude<MagicSquareInputType, "rejected"> {
  const { cells, memos } = session.puzzleState;
  if (inputMode === "memo") {
    return memos[cellIndex]?.includes(value) ? "memo-written" : "memo-erased";
  }
  return cells[cellIndex] === value ? "placed" : "removed";
}

export function inputMagicSquareSessionValue(
  session: MagicSquareSession,
  inputMode: MagicSquareInputMode,
  value: number,
  inputAt: number,
): { session: MagicSquareSession; type: MagicSquareInputType } {
  const { selectedCellIndex: cellIndex } = session;
  const operated =
    inputMode === "memo"
      ? toggleMagicSquareSessionMemo(session, value, inputAt)
      : enterMagicSquareSessionValue(session, value, inputAt);
  if (operated === session || cellIndex === null) {
    return { session, type: "rejected" };
  }
  return {
    session: operated,
    type: describeAcceptedInput(inputMode, operated, cellIndex, value),
  };
}

export function undoMagicSquareSession(
  session: MagicSquareSession,
): MagicSquareSession {
  if (!canUndoMagicSquareSession(session)) {
    return session;
  }
  const { puzzleState, cellIndex } = session.history.at(-1)!;
  return changeCell(
    {
      ...session,
      history: session.history.slice(0, -1),
      undoCount: session.undoCount + 1,
    },
    cellIndex,
    puzzleState,
  );
}

export function restartMagicSquareSession(
  session: MagicSquareSession,
): MagicSquareSession {
  if (!canRestartMagicSquareSession(session)) {
    return session;
  }
  const { givens } = session.problem;
  const placedCount = session.puzzleState.cells.filter(
    (cell, cellIndex) =>
      cell !== null && !isMagicSquareGivenCell(givens, cellIndex),
  ).length;
  return {
    ...session,
    puzzleState: createMagicSquareInitialState(givens),
    history: [],
    correctionCount: session.correctionCount + placedCount,
    editingCell: null,
    restartCount: session.restartCount + 1,
  };
}

export function startMagicSquareSessionFromCurrentBoard(
  session: MagicSquareSession,
): MagicSquareSession {
  return {
    ...session,
    selectedCellIndex: null,
    history: [],
    correctionCount: 0,
    editingCell: null,
    undoCount: 0,
    restartCount: 0,
  };
}

export function canUndoMagicSquareSession(
  session: MagicSquareSession,
): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function canRestartMagicSquareSession(
  session: MagicSquareSession,
): boolean {
  return (
    session.status === "playing" &&
    !isSameMagicSquareState(
      session.puzzleState,
      createMagicSquareInitialState(session.problem.givens),
    )
  );
}

export function getMagicSquareSessionCorrectionCount(
  session: MagicSquareSession,
): number {
  return session.correctionCount;
}

export function listMagicSquareSessionValueStates(
  session: MagicSquareSession,
  inputMode: MagicSquareInputMode,
): MagicSquareValueState[] {
  return inputMode === "memo"
    ? listMagicSquareMemoValueStates(
        session.puzzleState,
        session.selectedCellIndex,
      )
    : listMagicSquareValueStates(
        session.problem.givens,
        session.puzzleState,
        session.selectedCellIndex,
      );
}

export function getMagicSquareSessionResult(
  session: MagicSquareSession,
): MagicSquareSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }
  return {
    elapsedMs,
    correctionCount: getMagicSquareSessionCorrectionCount(session),
    undoCount: session.undoCount,
    restartCount: session.restartCount,
  };
}
