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
  continuesToSmallerNumberSnakeNumber,
  findNumberBlockingNumberSnakeTrace,
  findNumberSnakeNumberAfterPlacing,
  findNumberSnakeNumberNear,
  type NumberSnakeStep,
  type NumberSnakeTraceHead,
  placeNumberSnakeNumber,
  removeNumberSnakeNumber,
} from "@/games/number-snake/puzzle/transitions";
import {
  countNumberSnakeCorrections,
  decidePendingNumberSnakeNumbers,
  initialNumberSnakeJudgments,
  type NumberSnakeJudgments,
  recordNumberSnakeNumbersChange,
} from "@/games/number-snake/session/placement-judgments";
import { type GameSession, getClearedSessionElapsedMs } from "@/games/session";

/** 置き直しは待ったで減らさないので、ここに含めない。 */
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
  /** 盤面を変えて履歴に入ったか。入ったなぞりは、待った1回で全部戻る。 */
  recorded: boolean;
  /** 始めたマスから進めなかったとき、ほかのマスにある続く数字。 */
  blockedByNumber: number | null;
};

export type NumberSnakeSession = GameSession<
  NumberSnakeProblem,
  NumberSnakeNumbers
> & {
  selectedNumber: number | null;
  inputCount: number;
  undoCount: number;
  restartCount: number;
  judgments: NumberSnakeJudgments;
  /** 続けて置く向きを知るための、直前に置いた数字。選び直す・外す・待ったで途切れたら `null`。 */
  latestPlacedNumber: number | null;
  history: readonly NumberSnakeSessionSnapshot[];
  trace: NumberSnakeTrace | null;
};

export type NumberSnakeSessionResult = {
  elapsedMs: number;
  correctionCount: number;
  undoCount: number;
  restartCount: number;
  inputCount: number;
};

function getInitialPuzzleFields({ board }: NumberSnakeProblem) {
  return {
    puzzleState: board.givens,
    selectedNumber: findNumberSnakeNumberAfterPlacing(board.givens, 1),
    history: [],
    latestPlacedNumber: null,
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
    judgments: initialNumberSnakeJudgments,
    ...getInitialPuzzleFields(problem),
  };
}

export function takeNumberSnakeSessionSnapshot({
  puzzleState,
  selectedNumber,
}: NumberSnakeSession): NumberSnakeSessionSnapshot {
  return { puzzleState, selectedNumber };
}

type NumbersChange = {
  numbers: NumberSnakeNumbers;
  selectedNumber: number | null;
  placedNumber: number | null;
  trace?: NumberSnakeTrace;
};

function applyNumbers(
  session: NumberSnakeSession,
  { numbers, selectedNumber, placedNumber, trace }: NumbersChange,
  operatedAt: number,
): NumberSnakeSession {
  const { size } = session.problem.board;
  const continuesTrace = Boolean(trace && session.trace?.recorded);
  const judgments = recordNumberSnakeNumbersChange(session.judgments, {
    size,
    before: session.puzzleState,
    after: numbers,
    undone: false,
  });
  const next: NumberSnakeSession = {
    ...session,
    puzzleState: numbers,
    selectedNumber,
    latestPlacedNumber: placedNumber,
    inputCount: session.inputCount + (continuesTrace ? 0 : 1),
    judgments,
    history: continuesTrace
      ? session.history
      : [...session.history, takeNumberSnakeSessionSnapshot(session)],
    trace: trace ? { ...trace, recorded: true } : null,
  };
  return isNumberSnakeSolved(size, numbers)
    ? {
        ...next,
        status: "cleared",
        clearedAt: operatedAt,
        judgments: decidePendingNumberSnakeNumbers(judgments, size),
        trace: null,
      }
    : next;
}

function selectUnplacedNumber(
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

export function selectNumberSnakeSessionNumber(
  session: NumberSnakeSession,
  number: number,
): NumberSnakeSession {
  const selected = selectUnplacedNumber(session, number);
  return selected === session ? session : forgetLatestPlacedNumber(selected);
}

/** 小さい方へ続けて置いていれば、見えている数字を飛ばして、同じ向きの次の数字を選ぶ。 */
function findNumberAfterPlacing(
  { latestPlacedNumber }: NumberSnakeSession,
  numbers: NumberSnakeNumbers,
  placed: number,
  traceStep?: NumberSnakeStep,
): number | null {
  const goesToSmaller =
    traceStep === -1 ||
    (latestPlacedNumber !== null &&
      continuesToSmallerNumberSnakeNumber(numbers, latestPlacedNumber, placed));
  return goesToSmaller
    ? findNumberSnakeNumberNear(numbers, placed, -1)
    : findNumberSnakeNumberAfterPlacing(numbers, placed);
}

function forgetLatestPlacedNumber(
  session: NumberSnakeSession,
): NumberSnakeSession {
  return session.latestPlacedNumber === null
    ? session
    : { ...session, latestPlacedNumber: null };
}

function selectNumberNear(
  session: NumberSnakeSession,
  from: number,
  step: NumberSnakeStep,
): NumberSnakeSession {
  const next = findNumberSnakeNumberNear(session.puzzleState, from, step);
  return next === null ? session : selectUnplacedNumber(session, next);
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
          selectedNumber: findNumberAfterPlacing(
            session,
            numbers,
            selectedNumber,
          ),
          placedNumber: selectedNumber,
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
    return selectNumberNear(forgetLatestPlacedNumber(session), number, 1);
  }

  return applyNumbers(
    session,
    {
      numbers: removeNumberSnakeNumber(board, session.puzzleState, cellIndex),
      selectedNumber: number,
      placedNumber: null,
    },
    operatedAt,
  );
}

function beginTraceAt(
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
      recorded: false,
      blockedByNumber: null,
    };
    return selectNumberNear(
      { ...session, trace, latestPlacedNumber: null },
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
        recorded: false,
        blockedByNumber: null,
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
      placedNumber: null,
      trace: nextTrace,
    },
    operatedAt,
  );
  // 始める前の盤面まで引き戻したなぞりは、待ったで戻すものが無いので履歴に残さない。
  return hasSameNumbers(
    retreated.puzzleState,
    retreated.history.at(-1)?.puzzleState,
  )
    ? {
        ...retreated,
        history: retreated.history.slice(0, -1),
        inputCount: retreated.inputCount - 1,
        trace: { ...nextTrace, recorded: false },
      }
    : retreated;
}

/** 続く数字がほかのマスにあって始めたマスから進めなければ、その数字を残す。 */
function blockTrace(
  session: NumberSnakeSession,
  trace: NumberSnakeTrace,
  head: NumberSnakeTraceHead,
  cellIndex: number,
  step: NumberSnakeStep,
): NumberSnakeSession {
  const blockedByNumber =
    trace.stops.length === 1
      ? findNumberBlockingNumberSnakeTrace(
          session.problem.board,
          session.puzzleState,
          head,
          cellIndex,
          step,
        )
      : null;
  return blockedByNumber === null || blockedByNumber === trace.blockedByNumber
    ? session
    : { ...session, trace: { ...trace, blockedByNumber } };
}

/** 指が入ったマスへなぞりを進める。1つ手前に通ったマスへ戻れば、その分を引き戻す。 */
function extendTraceTo(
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
    return blockTrace(session, trace, head, cellIndex, step);
  }

  const placed = advanced.numbers !== session.puzzleState;
  const nextTrace = {
    ...trace,
    stops: [...trace.stops, { ...advanced.head, placed }],
    blockedByNumber: null,
  };
  return placed
    ? applyNumbers(
        session,
        {
          numbers: advanced.numbers,
          selectedNumber: findNumberAfterPlacing(
            session,
            advanced.numbers,
            advanced.head.number,
            step,
          ),
          placedNumber: advanced.head.number,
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

/** 指が続けて入ったマスを、1つの操作としてなぞる。 */
export function extendNumberSnakeSessionTrace(
  session: NumberSnakeSession,
  cellIndices: readonly number[],
  operatedAt: number,
): NumberSnakeSession {
  return cellIndices.reduce(
    (current, cellIndex) => extendTraceTo(current, cellIndex, operatedAt),
    session,
  );
}

/**
 * `cellIndices` は、始めるマスと、続けて入ったマス。空いているマスからは選んでいる数字を置いて始め、数字のあるマスからは
 * その数字の続きを、大きい方か小さい方へなぞる。
 */
export function beginNumberSnakeSessionTrace(
  session: NumberSnakeSession,
  [startCellIndex, ...cellIndices]: readonly number[],
  operatedAt: number,
): NumberSnakeSession {
  return startCellIndex === undefined
    ? session
    : extendNumberSnakeSessionTrace(
        beginTraceAt(session, startCellIndex, operatedAt),
        cellIndices,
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
    judgments: recordNumberSnakeNumbersChange(session.judgments, {
      size: session.problem.board.size,
      before: session.puzzleState,
      after: previous.puzzleState,
      undone: true,
    }),
    history: session.history.slice(0, -1),
    latestPlacedNumber: null,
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
    judgments: recordNumberSnakeNumbersChange(session.judgments, {
      size: problem.board.size,
      before: session.puzzleState,
      after: problem.board.givens,
      undone: false,
    }),
    restartCount: session.restartCount + 1,
  };
}

export function getNumberSnakeSessionCorrectionCount({
  judgments,
  problem,
}: NumberSnakeSession): number {
  return countNumberSnakeCorrections(judgments, problem.board.size);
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
    correctionCount: getNumberSnakeSessionCorrectionCount(session),
    undoCount: session.undoCount,
    restartCount: session.restartCount,
    inputCount: session.inputCount,
  };
}
