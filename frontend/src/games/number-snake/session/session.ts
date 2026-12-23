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
  findNumberSnakeNumberAfterPlacing,
  findNumberSnakeNumberNear,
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

type NumberSnakeTrace = {
  head: NumberSnakeTraceHead;
  /** 盤面を変えたなぞりは、履歴の1件として待った1回で戻る。 */
  recorded: boolean;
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
  const continuesRecord =
    trace !== undefined && session.trace?.recorded === true;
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
      ? [...session.latestPlacedNumbers, ...placedNumbers]
      : placedNumbers,
    trace: trace ? { ...trace, recorded: true } : null,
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
): NumberSnakeSession {
  const next = findNumberSnakeNumberNear(session.puzzleState, from);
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
    return selectNumberNear(session, number);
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

/** 空いているマスからは選んでいる数字を置いて始め、数字のあるマスからはその数字の続きをなぞる。 */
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
    return {
      ...session,
      trace: { head: { number, cellIndex }, recorded: false },
    };
  }

  const { selectedNumber } = session;
  return selectedNumber === null
    ? session
    : placeSelectedNumber({ ...session, trace: null }, cellIndex, operatedAt, {
        head: { number: selectedNumber, cellIndex },
        recorded: false,
      });
}

export function extendNumberSnakeSessionTrace(
  session: NumberSnakeSession,
  cellIndex: number,
  operatedAt: number,
): NumberSnakeSession {
  const { trace } = session;
  if (session.status !== "playing" || trace === null) {
    return session;
  }

  const { numbers, head } = advanceNumberSnakeTrace(
    session.problem.board,
    session.puzzleState,
    trace.head,
    cellIndex,
  );
  if (head === trace.head) {
    return session;
  }

  const nextTrace = { ...trace, head };
  return numbers === session.puzzleState
    ? selectNumberNear({ ...session, trace: nextTrace }, head.number)
    : applyNumbers(
        session,
        {
          numbers,
          selectedNumber: findNumberSnakeNumberAfterPlacing(
            numbers,
            head.number,
          ),
          trace: nextTrace,
        },
        operatedAt,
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
