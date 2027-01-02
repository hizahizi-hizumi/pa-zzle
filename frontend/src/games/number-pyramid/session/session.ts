import {
  assertNumberPyramidProblem,
  type NumberPyramidProblem,
} from "@/games/number-pyramid/problem/problem";
import {
  getNumberPyramidCellPosition,
  isNumberPyramidCellIndex,
  type NumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";
import {
  isPartialNumberPyramidNumber,
  NUMBER_PYRAMID_DIGITS,
  type NumberPyramidDigit,
} from "@/games/number-pyramid/puzzle/number-entry";
import {
  fillNumberPyramidSums,
  findNumberPyramidViolations,
  isNumberPyramidSolved,
  type NumberPyramidViolations,
} from "@/games/number-pyramid/puzzle/rules";
import {
  createNumberPyramidInitialState,
  enterNumberPyramidDigit,
  eraseNumberPyramidCell,
  finishNumberPyramidMemoDraft,
  getNumberPyramidMemo,
  isSameNumberPyramidState,
  listShownNumberPyramidMemoNumbers,
  type NumberPyramidState,
  writeNumberPyramidMemoDigit,
} from "@/games/number-pyramid/puzzle/state";
import {
  countNumberPyramidCellChange,
  countNumberPyramidRestart,
  type NumberPyramidCorrections,
  noNumberPyramidCorrections,
} from "@/games/number-pyramid/session/correction";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

export type NumberPyramidInputMode = "value" | "memo";

type NumberPyramidSessionHistoryEntry = {
  puzzleState: NumberPyramidState;
  cellIndex: number;
};

/** マスを選んでから、ほかのマスを選ぶまでに変えたマス。 */
type NumberPyramidEditingCell = {
  cellIndex: number;
  /** 続けて書いている物。次の数字が、桁の足りない数の続きになる。 */
  writingMode: NumberPyramidInputMode | null;
  /** 次の桁を、履歴の最後の1手の続きにできるか。 */
  continuesLastMove: boolean;
};

export type NumberPyramidSession = GameSession<
  NumberPyramidProblem,
  NumberPyramidState
> & {
  selectedCellIndex: number | null;
  history: readonly NumberPyramidSessionHistoryEntry[];
  editingCell: NumberPyramidEditingCell | null;
  corrections: NumberPyramidCorrections;
  undoCount: number;
  restartCount: number;
};

export type NumberPyramidSessionResult = {
  elapsedMs: number;
  correctionCount: number;
  undoCount: number;
  restartCount: number;
};

export function createNumberPyramidSession(
  problem: NumberPyramidProblem,
  startedAt: number,
): NumberPyramidSession {
  assertNumberPyramidProblem(problem);
  return createNumberPyramidFigureSession(problem, startedAt);
}

/** 遊び方の図のように、問題集に無い大きさの盤でも、本番と同じに動くセッションを作る。 */
export function createNumberPyramidFigureSession(
  problem: NumberPyramidProblem,
  startedAt: number,
): NumberPyramidSession {
  return {
    status: "playing",
    problem,
    puzzleState: createNumberPyramidInitialState(problem.clues),
    startedAt,
    clearedAt: null,
    selectedCellIndex: null,
    history: [],
    editingCell: null,
    corrections: noNumberPyramidCorrections,
    undoCount: 0,
    restartCount: 0,
  };
}

/** 遊ぶ人が入れた数に、足し算で埋まる数を合わせた、見せて判定する盤面。 */
export function getNumberPyramidSessionBoard({
  puzzleState: { baseSize, cells },
}: Pick<NumberPyramidSession, "puzzleState">): NumberPyramidBoard {
  return fillNumberPyramidSums({ baseSize, cells });
}

/** 遊ぶ人が入れたのではなく、足し算で埋まっているマス。 */
export function listNumberPyramidSessionSumCells(
  session: NumberPyramidSession,
): number[] {
  return getNumberPyramidSessionBoard(session).cells.flatMap(
    (value, cellIndex) =>
      value !== null && session.puzzleState.cells[cellIndex] === null
        ? [cellIndex]
        : [],
  );
}

/** 桁の足りない数は、続けて書いている間だけ調べない。選び直しただけなら、数字を押すまで調べる。 */
export function findNumberPyramidSessionViolations(
  session: NumberPyramidSession,
): NumberPyramidViolations {
  const { editingCell } = session;
  return findNumberPyramidViolations(
    getNumberPyramidSessionBoard(session),
    editingCell?.writingMode === "value" ? editingCell.cellIndex : null,
  );
}

function finishSelectedMemoDraft(
  session: NumberPyramidSession,
): NumberPyramidSession {
  const { selectedCellIndex, history } = session;
  if (selectedCellIndex === null) {
    return session;
  }
  const puzzleState = finishNumberPyramidMemoDraft(
    session.puzzleState,
    selectedCellIndex,
  );
  if (puzzleState === session.puzzleState) {
    return session;
  }
  const lastMove = history.at(-1);
  return {
    ...session,
    puzzleState,
    history:
      lastMove !== undefined &&
      isSameNumberPyramidState(lastMove.puzzleState, puzzleState)
        ? history.slice(0, -1)
        : history,
  };
}

/** 続けて書いている数をそこで終え、次の数字から新しい数を始める。 */
export function finishNumberPyramidSessionWriting(
  session: NumberPyramidSession,
): NumberPyramidSession {
  const { editingCell } = session;
  return editingCell !== null && isWritingNumberPyramidSession(session)
    ? {
        ...finishSelectedMemoDraft(session),
        editingCell: {
          ...editingCell,
          writingMode: null,
          continuesLastMove: false,
        },
      }
    : session;
}

/** 選んでいるマスをもう一度押すと、次の数字を、書いている数の続きにしない。 */
export function selectNumberPyramidSessionCell(
  session: NumberPyramidSession,
  cellIndex: number,
): NumberPyramidSession {
  if (
    session.status !== "playing" ||
    !isNumberPyramidCellIndex(session.problem.clues.baseSize, cellIndex)
  ) {
    return session;
  }
  if (session.selectedCellIndex === cellIndex) {
    return finishNumberPyramidSessionWriting(session);
  }
  return {
    ...finishSelectedMemoDraft(session),
    selectedCellIndex: cellIndex,
    editingCell: null,
  };
}

/** 選んだままだと、次に押した数字が、そのマスに入る。 */
export function deselectNumberPyramidSessionCell(
  session: NumberPyramidSession,
): NumberPyramidSession {
  return session.selectedCellIndex === null
    ? session
    : {
        ...finishSelectedMemoDraft(session),
        selectedCellIndex: null,
        editingCell: null,
      };
}

/** 解き終えた盤を、`selectedCellIndex` のマスを選んで遊んでいる段に戻す。遊び方の例を、解き終えた後も続けて触れるようにするため。 */
export function reopenNumberPyramidFigureSession(
  session: NumberPyramidSession,
  selectedCellIndex: number | null,
): NumberPyramidSession {
  return session.status === "cleared"
    ? { ...session, status: "playing", clearedAt: null, selectedCellIndex }
    : session;
}

function listEditableCells({ problem }: NumberPyramidSession): number[] {
  return problem.clues.cells.flatMap((clue, cellIndex) =>
    clue === null ? [cellIndex] : [],
  );
}

function hasPartialNumber(
  puzzleState: NumberPyramidState,
  cellIndex: number,
  inputMode: NumberPyramidInputMode,
): boolean {
  if (inputMode === "memo") {
    return getNumberPyramidMemo(puzzleState, cellIndex).draft !== null;
  }
  const value = puzzleState.cells[cellIndex] ?? null;
  return (
    value !== null &&
    isPartialNumberPyramidNumber(
      getNumberPyramidCellPosition(puzzleState.baseSize, cellIndex).row,
      value,
    )
  );
}

function isWritingNumber(
  { puzzleState, editingCell }: NumberPyramidSession,
  cellIndex: number,
  inputMode: NumberPyramidInputMode,
): boolean {
  return (
    editingCell?.cellIndex === cellIndex &&
    editingCell.writingMode === inputMode &&
    hasPartialNumber(puzzleState, cellIndex, inputMode)
  );
}

/** 桁の足りない数かメモを、続けて書いている途中か。 */
export function isWritingNumberPyramidSession(
  session: NumberPyramidSession,
): boolean {
  const { editingCell } = session;
  return (
    editingCell !== null &&
    editingCell.writingMode !== null &&
    isWritingNumber(session, editingCell.cellIndex, editingCell.writingMode)
  );
}

/** 1つの数を書き終えるまでに続けて押した桁を、1手にまとめる。 */
function editCell(
  session: NumberPyramidSession,
  cellIndex: number,
  inputMode: NumberPyramidInputMode,
  puzzleState: NumberPyramidState,
  edit: { entersNumber: boolean; editedAt: number },
): NumberPyramidSession {
  if (puzzleState === session.puzzleState) {
    // 桁の足りない数と同じ数字から書き始めると、盤面は変わらないが、次の数字はその続きになる。
    return hasPartialNumber(puzzleState, cellIndex, inputMode)
      ? {
          ...session,
          editingCell: {
            cellIndex,
            writingMode: inputMode,
            continuesLastMove: false,
          },
        }
      : session;
  }
  const lastMove = session.history.at(-1);
  const continues =
    lastMove !== undefined &&
    // メモはまとめて消すので、書く前ではなく、消す直前の姿へ戻せるようにする。
    (edit.entersNumber || inputMode === "value") &&
    session.editingCell?.continuesLastMove === true &&
    isWritingNumber(session, cellIndex, inputMode);
  const cancelled =
    continues && isSameNumberPyramidState(lastMove.puzzleState, puzzleState);
  const edited: NumberPyramidSession = {
    ...session,
    corrections: countNumberPyramidCellChange(session.corrections, {
      cellIndex,
      before: session.puzzleState,
      after: puzzleState,
      entersNumber: edit.entersNumber,
      isJustEntered: session.editingCell?.cellIndex === cellIndex,
    }),
    puzzleState,
    history: cancelled
      ? session.history.slice(0, -1)
      : continues
        ? session.history
        : [...session.history, { puzzleState: session.puzzleState, cellIndex }],
    editingCell: {
      cellIndex,
      writingMode: inputMode,
      continuesLastMove: !cancelled,
    },
  };
  return isNumberPyramidSolved(getNumberPyramidSessionBoard(edited))
    ? {
        ...edited,
        status: "cleared",
        clearedAt: edit.editedAt,
        selectedCellIndex: null,
        editingCell: null,
      }
    : edited;
}

function findEditableCell({
  status,
  selectedCellIndex,
  problem,
}: NumberPyramidSession): number | null {
  return status === "playing" &&
    selectedCellIndex !== null &&
    problem.clues.cells[selectedCellIndex] === null
    ? selectedCellIndex
    : null;
}

function inputDigitToCell(
  session: NumberPyramidSession,
  cellIndex: number,
  inputMode: NumberPyramidInputMode,
  digit: NumberPyramidDigit,
): NumberPyramidState | null {
  const { puzzleState } = session;
  const continuesWriting = isWritingNumber(session, cellIndex, inputMode);
  if (inputMode === "value") {
    return enterNumberPyramidDigit(
      puzzleState,
      cellIndex,
      digit,
      continuesWriting,
    );
  }
  return getNumberPyramidSessionBoard(session).cells[cellIndex] === null
    ? writeNumberPyramidMemoDigit(
        puzzleState,
        cellIndex,
        digit,
        continuesWriting,
      )
    : null;
}

export function inputNumberPyramidSessionDigit(
  session: NumberPyramidSession,
  inputMode: NumberPyramidInputMode,
  digit: NumberPyramidDigit,
  inputAt: number,
): NumberPyramidSession {
  const cellIndex = findEditableCell(session);
  const puzzleState =
    cellIndex === null
      ? null
      : inputDigitToCell(session, cellIndex, inputMode, digit);
  return cellIndex === null || puzzleState === null
    ? session
    : editCell(session, cellIndex, inputMode, puzzleState, {
        entersNumber: true,
        editedAt: inputAt,
      });
}

/** 選んだマスに今押せる数字。もう入っている数字を押しても盤面は変わらないが、押せるものとして返す。 */
export function listNumberPyramidSessionInputDigits(
  session: NumberPyramidSession,
  inputMode: NumberPyramidInputMode,
): NumberPyramidDigit[] {
  const cellIndex = findEditableCell(session);
  return cellIndex === null
    ? []
    : NUMBER_PYRAMID_DIGITS.filter(
        (digit) =>
          inputDigitToCell(session, cellIndex, inputMode, digit) !== null,
      );
}

export type NumberPyramidInputType =
  | "entered"
  | "continued"
  | "memo-written"
  | "memo-erased";

/** 数字を押して盤面がどう変わったか。変わらなければ `null`。 */
export function describeNumberPyramidSessionInput(
  before: NumberPyramidSession,
  after: NumberPyramidSession,
  inputMode: NumberPyramidInputMode,
): NumberPyramidInputType | null {
  const cellIndex = before.selectedCellIndex;
  if (cellIndex === null || before.puzzleState === after.puzzleState) {
    return null;
  }
  if (inputMode === "value") {
    return isWritingNumber(before, cellIndex, inputMode)
      ? "continued"
      : "entered";
  }
  const [beforeCount, afterCount] = [before, after].map(
    ({ puzzleState }) =>
      listShownNumberPyramidMemoNumbers(
        getNumberPyramidMemo(puzzleState, cellIndex),
      ).length,
  );
  return afterCount! < beforeCount! ? "memo-erased" : "memo-written";
}

/** 操作によって、足し算で埋まる数が新しく入ったか変わったか。 */
export function fillsNumberPyramidSessionSums(
  before: NumberPyramidSession,
  after: NumberPyramidSession,
): boolean {
  const beforeCells = getNumberPyramidSessionBoard(before).cells;
  const afterCells = getNumberPyramidSessionBoard(after).cells;
  return listNumberPyramidSessionSumCells(after).some(
    (cellIndex) => afterCells[cellIndex] !== beforeCells[cellIndex],
  );
}

function eraseCell(
  session: NumberPyramidSession,
  cellIndex: number,
): NumberPyramidState {
  const { puzzleState } = session;
  // 足し算で埋まった数は消せない。その下に隠れたメモも、見えないまま消さない。
  const filledBySum =
    puzzleState.cells[cellIndex] === null &&
    getNumberPyramidSessionBoard(session).cells[cellIndex] !== null;
  return filledBySum
    ? puzzleState
    : eraseNumberPyramidCell(puzzleState, cellIndex);
}

export function canEraseNumberPyramidSessionCell(
  session: NumberPyramidSession,
): boolean {
  const cellIndex = findEditableCell(session);
  return (
    cellIndex !== null && eraseCell(session, cellIndex) !== session.puzzleState
  );
}

/** 間違えて入れた上の段の数を消すと、足し算で埋まって完成することがある。 */
export function eraseNumberPyramidSessionCell(
  session: NumberPyramidSession,
  erasedAt: number,
): NumberPyramidSession {
  const cellIndex = findEditableCell(session);
  return cellIndex === null || !canEraseNumberPyramidSessionCell(session)
    ? session
    : editCell(
        session,
        cellIndex,
        session.puzzleState.cells[cellIndex] === null ? "memo" : "value",
        eraseCell(session, cellIndex),
        { entersNumber: false, editedAt: erasedAt },
      );
}

export function canUndoNumberPyramidSession({
  status,
  history,
}: NumberPyramidSession): boolean {
  return status === "playing" && history.length > 0;
}

/** どこが戻ったかが分かるよう、戻ったマスを選ぶ。 */
export function undoNumberPyramidSession(
  session: NumberPyramidSession,
): NumberPyramidSession {
  const lastMove = session.history.at(-1);
  if (!canUndoNumberPyramidSession(session) || lastMove === undefined) {
    return session;
  }
  const { puzzleState, cellIndex } = lastMove;
  return {
    ...session,
    corrections: countNumberPyramidCellChange(session.corrections, {
      cellIndex,
      before: session.puzzleState,
      after: puzzleState,
      entersNumber: false,
      isJustEntered: session.editingCell?.cellIndex === cellIndex,
    }),
    puzzleState,
    selectedCellIndex: cellIndex,
    history: session.history.slice(0, -1),
    editingCell: { cellIndex, writingMode: null, continuesLastMove: false },
    undoCount: session.undoCount + 1,
  };
}

export function canRestartNumberPyramidSession({
  status,
  problem,
  puzzleState,
}: NumberPyramidSession): boolean {
  return (
    status === "playing" &&
    !isSameNumberPyramidState(
      puzzleState,
      createNumberPyramidInitialState(problem.clues),
    )
  );
}

export function restartNumberPyramidSession(
  session: NumberPyramidSession,
): NumberPyramidSession {
  if (!canRestartNumberPyramidSession(session)) {
    return session;
  }
  return {
    ...session,
    puzzleState: createNumberPyramidInitialState(session.problem.clues),
    selectedCellIndex: null,
    history: [],
    editingCell: null,
    corrections: countNumberPyramidRestart(
      session.corrections,
      session.puzzleState,
      listEditableCells(session),
    ),
    restartCount: session.restartCount + 1,
  };
}

export function getNumberPyramidSessionResult(
  session: NumberPyramidSession,
): NumberPyramidSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  return elapsedMs === null
    ? null
    : {
        elapsedMs,
        correctionCount: session.corrections.count,
        undoCount: session.undoCount,
        restartCount: session.restartCount,
      };
}
