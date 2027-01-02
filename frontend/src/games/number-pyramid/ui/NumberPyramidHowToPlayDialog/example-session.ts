import {
  createNumberPyramidInputOperation,
  type NumberPyramidOperation,
} from "@/games/number-pyramid/play/use-number-pyramid-play";
import {
  getNumberPyramidCellPosition,
  parseNumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";
import {
  isPartialNumberPyramidNumber,
  type NumberPyramidDigit,
} from "@/games/number-pyramid/puzzle/number-entry";
import {
  getNumberPyramidMemo,
  isSameNumberPyramidState,
} from "@/games/number-pyramid/puzzle/state";
import {
  createNumberPyramidFigureSession,
  eraseNumberPyramidSessionCell,
  fillsNumberPyramidSessionSums,
  findNumberPyramidSessionViolations,
  getNumberPyramidSessionBoard,
  inputNumberPyramidSessionDigit,
  type NumberPyramidInputMode,
  type NumberPyramidSession,
  selectNumberPyramidSessionCell,
} from "@/games/number-pyramid/session/session";

export type NumberPyramidExampleBoard = {
  /** 最初からある数と、遊ぶ人が入れた数を、上の段から順に書く。空きは `.` で書く。 */
  rows: readonly string[];
  /** 最初からある数だけを、`rows` と同じ形で書く。 */
  clueRows: readonly string[];
  memo?: { cellIndex: number; numbers: readonly number[] };
};

export type NumberPyramidExampleState = {
  sessions: readonly NumberPyramidSession[];
  inputMode: NumberPyramidInputMode;
};

export type NumberPyramidExamplePress =
  | { kind: "cell"; board: number; cellIndex: number }
  | { kind: "digit"; digit: NumberPyramidDigit }
  | { kind: "erase" }
  | { kind: "memo" };

// 例には経過時間が無いので、いつ押しても同じ盤面になる値にする。
const EXAMPLE_TIME = 0;

export function createNumberPyramidExampleSession({
  rows,
  clueRows,
  memo,
}: NumberPyramidExampleBoard): NumberPyramidSession {
  const session = createNumberPyramidFigureSession(
    { clues: parseNumberPyramidBoard(clueRows) },
    EXAMPLE_TIME,
  );
  return {
    ...session,
    puzzleState: {
      ...session.puzzleState,
      cells: parseNumberPyramidBoard(rows).cells,
      memos: session.puzzleState.memos.map((current, cellIndex) =>
        cellIndex === memo?.cellIndex
          ? { numbers: memo.numbers, draft: null }
          : current,
      ),
    },
  };
}

/** どの盤も選んでいなければ `null`。 */
export function findSelectedNumberPyramidExampleBoard({
  sessions,
}: NumberPyramidExampleState): number | null {
  const board = sessions.findIndex(
    ({ selectedCellIndex }) => selectedCellIndex !== null,
  );
  return board < 0 ? null : board;
}

/** 本番は解き終えると盤を押せなくなるが、例は解き終えた後も続けて触れるよう、押す前の選びのまま遊んでいる段に戻す。 */
function keepNumberPyramidExamplePlaying(
  before: NumberPyramidSession,
  after: NumberPyramidSession,
): NumberPyramidSession {
  return after.status === "cleared"
    ? {
        ...after,
        status: "playing",
        clearedAt: null,
        selectedCellIndex: before.selectedCellIndex,
      }
    : after;
}

export function pressNumberPyramidExample(
  state: NumberPyramidExampleState,
  press: NumberPyramidExamplePress,
  operationId = 0,
): {
  state: NumberPyramidExampleState;
  operation: NumberPyramidOperation | null;
} {
  const { sessions, inputMode } = state;
  if (press.kind === "memo") {
    return {
      state: { ...state, inputMode: inputMode === "memo" ? "value" : "memo" },
      operation: null,
    };
  }
  if (press.kind === "cell") {
    return {
      state: {
        ...state,
        sessions: sessions.map((session, board) =>
          board === press.board
            ? selectNumberPyramidSessionCell(session, press.cellIndex)
            : { ...session, selectedCellIndex: null, editingCell: null },
        ),
      },
      operation: null,
    };
  }

  const board = findSelectedNumberPyramidExampleBoard(state);
  const before = board === null ? undefined : sessions[board];
  if (before === undefined) {
    return { state, operation: null };
  }
  const after =
    press.kind === "erase"
      ? eraseNumberPyramidSessionCell(before, EXAMPLE_TIME)
      : inputNumberPyramidSessionDigit(
          before,
          inputMode,
          press.digit,
          EXAMPLE_TIME,
        );
  const operation =
    press.kind === "digit"
      ? createNumberPyramidInputOperation(operationId, before, after, inputMode)
      : after === before
        ? null
        : {
            id: operationId,
            type: "erased" as const,
            fillsSums: fillsNumberPyramidSessionSums(before, after),
          };
  return {
    state: {
      ...state,
      sessions: sessions.map((session, index) =>
        index === board
          ? keepNumberPyramidExamplePlaying(before, after)
          : session,
      ),
    },
    operation,
  };
}

function isWritingPartialNumber({
  editingCell,
  puzzleState,
}: NumberPyramidSession): boolean {
  if (editingCell === null) {
    return false;
  }
  const { cellIndex, writingMode } = editingCell;
  if (writingMode === "memo") {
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

/** 盤面に入っている数とメモが同じか。選んでいるマスは比べない。 */
export function isSameNumberPyramidExampleBoards(
  left: NumberPyramidExampleState,
  right: NumberPyramidExampleState,
): boolean {
  return (
    left.inputMode === right.inputMode &&
    left.sessions.every((session, board) => {
      const other = right.sessions[board];
      return (
        other !== undefined &&
        isSameNumberPyramidState(session.puzzleState, other.puzzleState)
      );
    })
  );
}

/** 次に同じ所を押すと、同じことが起きるか。 */
export function isSameNumberPyramidExampleState(
  left: NumberPyramidExampleState,
  right: NumberPyramidExampleState,
): boolean {
  return (
    isSameNumberPyramidExampleBoards(left, right) &&
    left.sessions.every((session, board) => {
      const other = right.sessions[board];
      return (
        other !== undefined &&
        session.selectedCellIndex === other.selectedCellIndex &&
        isWritingPartialNumber(session) === isWritingPartialNumber(other)
      );
    })
  );
}

export type NumberPyramidExampleVerdict = {
  verdict: "allowed" | "disallowed" | "incomplete";
  reason: string | null;
  /** 例が教えるルールには合っていて、ほかのルールで赤くなったわけ。 */
  otherRuleReason: string | null;
};

/** 全部埋まっていなければ、合っていない所が無い間は `incomplete`。 */
function toShapeVerdict(
  session: NumberPyramidSession,
  violated: boolean,
): NumberPyramidExampleVerdict["verdict"] {
  if (violated) {
    return "disallowed";
  }
  const filled = getNumberPyramidSessionBoard(session).cells.every(
    (value) => value !== null,
  );
  return filled && !isWritingPartialNumber(session) ? "allowed" : "incomplete";
}

/** 上のマスが、下の2マスを足した数になっているか。わけは、合っていない所の、無ければいちばん上のマスの足し算。 */
export function judgeNumberPyramidExampleSums(
  session: NumberPyramidSession,
): NumberPyramidExampleVerdict {
  const { mismatchedSums, repeatedBaseCellIndices } =
    findNumberPyramidSessionViolations(session);
  const verdict = toShapeVerdict(session, mismatchedSums.length > 0);
  const { baseSize, cells } = getNumberPyramidSessionBoard(session);
  const topCellIndex = cells.length - 1;
  const [left, right] = (
    mismatchedSums[0]?.addendCellIndices ?? [topCellIndex - 2, topCellIndex - 1]
  ).map((cellIndex) => cells[cellIndex] ?? null);
  const summable =
    baseSize > 1 &&
    left !== null &&
    left !== undefined &&
    right !== null &&
    right !== undefined;
  return {
    verdict,
    reason:
      verdict !== "incomplete" && summable
        ? `${left}＋${right}＝${left + right}`
        : null,
    otherRuleReason:
      verdict !== "disallowed" && repeatedBaseCellIndices.length > 0
        ? "同じ数がある"
        : null,
  };
}

/** いちばん下の段の数が、どれも違うか。 */
export function judgeNumberPyramidExampleBase(
  session: NumberPyramidSession,
): NumberPyramidExampleVerdict {
  const { mismatchedSums, repeatedBaseCellIndices } =
    findNumberPyramidSessionViolations(session);
  const [repeated] = repeatedBaseCellIndices;
  const { cells } = getNumberPyramidSessionBoard(session);
  return {
    verdict: toShapeVerdict(session, repeated !== undefined),
    reason:
      repeated === undefined
        ? null
        : `${cells[repeated]}が${repeatedBaseCellIndices.length}つ`,
    otherRuleReason:
      repeated === undefined && mismatchedSums.length > 0
        ? "足し算が合っていない"
        : null,
  };
}
