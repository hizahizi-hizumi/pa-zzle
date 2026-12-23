import {
  assertNumberSnakeProblem,
  type NumberSnakeProblem,
} from "@/games/number-snake/problem/problem";
import {
  isNumberSnakeGivenCell,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import { isNumberSnakeSolved } from "@/games/number-snake/puzzle/rules";
import {
  advanceNumberSnakeTrace,
  chooseNumberSnakeTraceStep,
  findNumberSnakeNumberAfterPlacing,
  findNumberSnakeNumberNear,
  type NumberSnakeStep,
  type NumberSnakeTraceHead,
  placeNumberSnakeNumber,
  removeNumberSnakeNumber,
} from "@/games/number-snake/puzzle/transitions";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** 外した回数は待ったで戻さないので、ここに含めない。 */
type NumberSnakeSessionSnapshot = {
  puzzleState: NumberSnakeNumbers;
  selectedNumber: number | null;
};

type NumberSnakeTraceStop = NumberSnakeTraceHead & {
  /** このなぞりで置いた数字か。前からあった数字は、引き戻しても盤面に残す。 */
  placed: boolean;
};

type NumberSnakeTrace = {
  /** 始めたマスから先端まで、通ったマスの順。 */
  stops: readonly NumberSnakeTraceStop[];
  /**
   * 盤面を初めて変える前の `latestPlacedNumbers`。まだ変えていなければ `null`。
   * 盤面を変えたなぞりは、履歴の1件として待った1回で戻る。
   */
  previousLatestPlacedNumbers: readonly number[] | null;
};

export type NumberSnakeSession = GameSession<
  NumberSnakeProblem,
  NumberSnakeNumbers
> & {
  selectedNumber: number | null;
  inputCount: number;
  undoCount: number;
  restartCount: number;
  withdrawalCount: number;
  history: readonly NumberSnakeSessionSnapshot[];
  /** 直前の操作で置いた数字。置いた直後の直しを、外したことに数えないために残す。 */
  latestPlacedNumbers: readonly number[];
  trace: NumberSnakeTrace | null;
};

export type NumberSnakeSessionResult = {
  elapsedMs: number;
  withdrawalCount: number;
  undoCount: number;
  restartCount: number;
  inputCount: number;
};

function getInitialPuzzleFields({ board }: NumberSnakeProblem) {
  return {
    puzzleState: board.givens,
    selectedNumber: findNumberSnakeNumberAfterPlacing(board.givens, 1),
    history: [],
    latestPlacedNumbers: [],
    trace: null,
  } satisfies Partial<NumberSnakeSession>;
}

export function createNumberSnakeSession(
  problem: NumberSnakeProblem,
  startedAt: number,
): NumberSnakeSession {
  assertNumberSnakeProblem(problem);
  return {
    status: "playing",
    problem,
    startedAt,
    clearedAt: null,
    inputCount: 0,
    undoCount: 0,
    restartCount: 0,
    withdrawalCount: 0,
    ...getInitialPuzzleFields(problem),
  };
}

function listNumbersOnlyIn(
  numbers: NumberSnakeNumbers,
  others: NumberSnakeNumbers,
): number[] {
  return numbers.flatMap((number, cellIndex) =>
    number === null || number === others[cellIndex] ? [] : [number],
  );
}

/** 数字を盤面から消す操作は、消し方によらずここを通して数える。 */
function countWithdrawals(
  session: NumberSnakeSession,
  nextNumbers: NumberSnakeNumbers,
): number {
  const withdrawn = listNumbersOnlyIn(session.puzzleState, nextNumbers).some(
    (number) => !session.latestPlacedNumbers.includes(number),
  );
  return session.withdrawalCount + (withdrawn ? 1 : 0);
}

type NumbersChange = {
  numbers: NumberSnakeNumbers;
  selectedNumber: number | null;
  trace?: NumberSnakeTrace;
};

function applyNumbers(
  session: NumberSnakeSession,
  { numbers, selectedNumber, trace }: NumbersChange,
  operatedAt: number,
): NumberSnakeSession {
  const previousLatestPlacedNumbers =
    (trace && session.trace?.previousLatestPlacedNumbers) ?? null;
  const continuesRecord = previousLatestPlacedNumbers !== null;
  const placedNumbers = listNumbersOnlyIn(numbers, session.puzzleState);
  const next: NumberSnakeSession = {
    ...session,
    puzzleState: numbers,
    selectedNumber,
    inputCount: session.inputCount + (continuesRecord ? 0 : 1),
    withdrawalCount: countWithdrawals(session, numbers),
    history: continuesRecord
      ? session.history
      : [
          ...session.history,
          {
            puzzleState: session.puzzleState,
            selectedNumber: session.selectedNumber,
          },
        ],
    latestPlacedNumbers: continuesRecord
      ? [...session.latestPlacedNumbers, ...placedNumbers].filter((number) =>
          numbers.includes(number),
        )
      : placedNumbers,
    trace: trace
      ? {
          ...trace,
          previousLatestPlacedNumbers:
            previousLatestPlacedNumbers ?? session.latestPlacedNumbers,
        }
      : null,
  };
  return isNumberSnakeSolved(session.problem.board.size, numbers)
    ? { ...next, status: "cleared", clearedAt: operatedAt, trace: null }
    : next;
}

export function selectNumberSnakeSessionNumber(
  session: NumberSnakeSession,
  number: number,
): NumberSnakeSession {
  const selectable =
    session.status === "playing" &&
    number !== session.selectedNumber &&
    Number.isInteger(number) &&
    number >= 1 &&
    number <= session.puzzleState.length &&
    !session.puzzleState.includes(number);
  return selectable ? { ...session, selectedNumber: number } : session;
}

function selectNumberNear(
  session: NumberSnakeSession,
  from: number,
  step: NumberSnakeStep,
): NumberSnakeSession {
  const next = findNumberSnakeNumberNear(session.puzzleState, from, step);
  return next === null
    ? session
    : selectNumberSnakeSessionNumber(session, next);
}

function placeSelectedNumber(
  session: NumberSnakeSession,
  cellIndex: number,
  operatedAt: number,
  trace?: NumberSnakeTrace,
): NumberSnakeSession {
  const { selectedNumber } = session;
  if (selectedNumber === null) {
    return session;
  }
  const numbers = placeNumberSnakeNumber(
    session.problem.board,
    session.puzzleState,
    cellIndex,
    selectedNumber,
  );
  return numbers === session.puzzleState
    ? session
    : applyNumbers(
        session,
        {
          numbers,
          selectedNumber: findNumberSnakeNumberAfterPlacing(
            numbers,
            selectedNumber,
          ),
          trace,
        },
        operatedAt,
      );
}

export function pressNumberSnakeSessionCell(
  session: NumberSnakeSession,
  cellIndex: number,
  operatedAt: number,
): NumberSnakeSession {
  const number = session.puzzleState[cellIndex];
  if (session.status !== "playing" || number === undefined) {
    return session;
  }

  if (number === null) {
    return placeSelectedNumber(session, cellIndex, operatedAt);
  }

  const { board } = session.problem;
  if (isNumberSnakeGivenCell(board, cellIndex)) {
    return selectNumberNear(session, number, 1);
  }

  return applyNumbers(
    session,
    {
      numbers: removeNumberSnakeNumber(board, session.puzzleState, cellIndex),
      selectedNumber: number,
    },
    operatedAt,
  );
}

/** 空いているマスからは選んでいる数字を置いて始め、数字のあるマスからはその数字の続きを、大きい方か小さい方へなぞる。 */
export function beginNumberSnakeSessionTrace(
  session: NumberSnakeSession,
  cellIndex: number,
  operatedAt: number,
): NumberSnakeSession {
  const number = session.puzzleState[cellIndex];
  if (session.status !== "playing" || number === undefined) {
    return session;
  }

  if (number !== null) {
    const trace = {
      stops: [{ number, cellIndex, placed: false }],
      previousLatestPlacedNumbers: null,
    };
    return selectNumberNear(
      { ...session, trace },
      number,
      chooseNumberSnakeTraceStep(
        session.puzzleState,
        number,
        session.selectedNumber,
      ),
    );
  }

  const { selectedNumber } = session;
  return selectedNumber === null
    ? session
    : placeSelectedNumber({ ...session, trace: null }, cellIndex, operatedAt, {
        stops: [{ number: selectedNumber, cellIndex, placed: true }],
        previousLatestPlacedNumbers: null,
      });
}

function hasSameNumbers(
  numbers: NumberSnakeNumbers,
  others: NumberSnakeNumbers | undefined,
): boolean {
  return numbers.every((number, cellIndex) => number === others?.[cellIndex]);
}

/**
 * なぞりの向きは、始めたマスから初めて進むときに決め、始めたマスへ引き戻すまで変えない。
 * 続く数字が見えているマスへ入れば、その数字の向きにする。
 */
function getTraceStep(
  { puzzleState, selectedNumber }: NumberSnakeSession,
  { stops }: NumberSnakeTrace,
  start: NumberSnakeTraceHead,
  cellIndex: number,
): NumberSnakeStep {
  const secondNumber = stops[1]?.number ?? puzzleState[cellIndex];
  if (secondNumber === start.number + 1) {
    return 1;
  }
  return secondNumber === start.number - 1
    ? -1
    : chooseNumberSnakeTraceStep(puzzleState, start.number, selectedNumber);
}

/** 先端から1つ手前のマスへ引き戻し、このなぞりで置いた数字なら外す。 */
function retreatTrace(
  session: NumberSnakeSession,
  trace: NumberSnakeTrace,
  operatedAt: number,
): NumberSnakeSession {
  const stops = trace.stops.slice(0, -1);
  const [left, head] = [trace.stops.at(-1), stops.at(-1)];
  if (!left || !head) {
    return session;
  }

  const nextTrace = { ...trace, stops };
  if (!left.placed) {
    return selectNumberNear(
      { ...session, trace: nextTrace },
      head.number,
      left.number > head.number ? 1 : -1,
    );
  }

  const retreated = applyNumbers(
    session,
    {
      numbers: removeNumberSnakeNumber(
        session.problem.board,
        session.puzzleState,
        left.cellIndex,
      ),
      selectedNumber: left.number,
      trace: nextTrace,
    },
    operatedAt,
  );
  // 始める前の盤面まで引き戻したなぞりは、何も変えなかったものとして履歴と回数に残さない。
  return hasSameNumbers(
    retreated.puzzleState,
    retreated.history.at(-1)?.puzzleState,
  )
    ? {
        ...retreated,
        history: retreated.history.slice(0, -1),
        inputCount: retreated.inputCount - 1,
        latestPlacedNumbers:
          trace.previousLatestPlacedNumbers ?? retreated.latestPlacedNumbers,
        trace: { ...nextTrace, previousLatestPlacedNumbers: null },
      }
    : retreated;
}

/** 指が入ったマスへなぞりを進める。1つ手前に通ったマスへ戻れば、その分を引き戻す。 */
export function extendNumberSnakeSessionTrace(
  session: NumberSnakeSession,
  cellIndex: number,
  operatedAt: number,
): NumberSnakeSession {
  const { trace } = session;
  const [start, head] = [trace?.stops[0], trace?.stops.at(-1)];
  if (session.status !== "playing" || !trace || !start || !head) {
    return session;
  }

  if (trace.stops.at(-2)?.cellIndex === cellIndex) {
    return retreatTrace(session, trace, operatedAt);
  }

  const step = getTraceStep(session, trace, start, cellIndex);
  const advanced = advanceNumberSnakeTrace(
    session.problem.board,
    session.puzzleState,
    head,
    cellIndex,
    step,
  );
  if (advanced.head === head) {
    return session;
  }

  const placed = advanced.numbers !== session.puzzleState;
  const nextTrace = {
    ...trace,
    stops: [...trace.stops, { ...advanced.head, placed }],
  };
  return placed
    ? applyNumbers(
        session,
        {
          numbers: advanced.numbers,
          selectedNumber: findNumberSnakeNumberAfterPlacing(
            advanced.numbers,
            advanced.head.number,
          ),
          trace: nextTrace,
        },
        operatedAt,
      )
    : selectNumberNear(
        { ...session, trace: nextTrace },
        advanced.head.number,
        step,
      );
}

export function endNumberSnakeSessionTrace(
  session: NumberSnakeSession,
): NumberSnakeSession {
  return session.trace === null ? session : { ...session, trace: null };
}

export function canUndoNumberSnakeSession(
  session: NumberSnakeSession,
): boolean {
  return session.status === "playing" && session.history.length > 0;
}

export function undoNumberSnakeSession(
  session: NumberSnakeSession,
): NumberSnakeSession {
  const previous = session.history.at(-1);
  if (session.status !== "playing" || previous === undefined) {
    return session;
  }

  return {
    ...session,
    ...previous,
    withdrawalCount: countWithdrawals(session, previous.puzzleState),
    history: session.history.slice(0, -1),
    latestPlacedNumbers: [],
    trace: null,
    undoCount: session.undoCount + 1,
  };
}

export function canRestartNumberSnakeSession(
  session: NumberSnakeSession,
): boolean {
  const { givens } = session.problem.board;
  return (
    session.status === "playing" &&
    session.puzzleState.some(
      (number, cellIndex) => number !== givens[cellIndex],
    )
  );
}

export function restartNumberSnakeSession(
  session: NumberSnakeSession,
): NumberSnakeSession {
  if (!canRestartNumberSnakeSession(session)) {
    return session;
  }

  const { problem } = session;
  return {
    ...session,
    ...getInitialPuzzleFields(problem),
    withdrawalCount: countWithdrawals(session, problem.board.givens),
    restartCount: session.restartCount + 1,
  };
}

export function getNumberSnakeSessionResult(
  session: NumberSnakeSession,
): NumberSnakeSessionResult | null {
  const elapsedMs = getClearedSessionElapsedMs(session);
  if (elapsedMs === null) {
    return null;
  }

  return {
    elapsedMs,
    withdrawalCount: session.withdrawalCount,
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    inputCount: session.inputCount,
  };
}
