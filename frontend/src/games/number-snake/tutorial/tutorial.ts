import type { NumberSnakeProblem } from "@/games/number-snake/problem/problem";
import {
  findSurroundingNumberSnakeNumbers,
  getNumberSnakeCellDistance,
  listNumberSnakeCellsByNumber,
  listUnplacedNumberSnakeNumbers,
  type NumberSnakeNumbers,
  parseNumberSnakeBoard,
  parseNumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import {
  listNumberSnakeLinks,
  type NumberSnakeLink,
} from "@/games/number-snake/puzzle/rules";
import {
  beginNumberSnakeSessionTrace,
  createNumberSnakeSession,
  endNumberSnakeSessionTrace,
  extendNumberSnakeSessionTrace,
  type NumberSnakeSession,
  pressNumberSnakeSessionCell,
  selectNumberSnakeSessionNumber,
} from "@/games/number-snake/session/session";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type NumberSnakeTutorialRuleId = "adjacent" | "trace" | "fill" | "gap";

export type NumberSnakeTutorialAction =
  /** `keyboard` は、読み上げ機能の押しも含む。 */
  | { type: "press"; cellIndex: number; source: "pointer" | "keyboard" }
  | { type: "select"; number: number }
  /** 始めるマスと、続けて入ったマス。 */
  | { type: "beginTrace"; cellIndices: readonly number[] }
  | { type: "extendTrace"; cellIndices: readonly number[] }
  | { type: "endTrace" };

export type NumberSnakeTutorialStep =
  TutorialStep<NumberSnakeTutorialRuleId> & {
    /** 手順で置く数字。小さい順。 */
    numbers: readonly number[];
    operation: "press" | "trace";
    /** `answer` は置くマス、`destination` はなぞって着くマス、`candidates` は置くマスを選ばせる候補。 */
    mark: {
      type: "answer" | "destination" | "candidates";
      cellIndices: readonly number[];
    } | null;
    /** 盤面の中で浮かび上がらせる、置くマスを決める物。 */
    spotlitCellIndices: readonly number[];
    /** 手順に無い操作をしたときに返す一言。 */
    redirection: TutorialMessage;
    /** 続く数字は離れていないが、答えと違うマスに置いたときに、起きたことを言う。 */
    mistakeHeadline: string | null;
  };

export type NumberSnakeTutorialBoardState = {
  session: NumberSnakeSession;
  moveCount: number;
  /** 最後の操作で置いた数字のマス。置いていなければ `null`。 */
  placedCellIndex: number | null;
};

export type NumberSnakeTutorialSituation = TutorialSituation<
  NumberSnakeTutorialRuleId,
  NumberSnakeTutorialStep
>;

const problem: NumberSnakeProblem = {
  board: parseNumberSnakeBoard([
    ".  .  16 17 18",
    "10 12 .  19 .",
    "9  .  13 25 .",
    ".  6  4  .  22",
    ".  1  .  3  .",
  ]),
};
const solution = parseNumberSnakeNumbers([
  "11 15 16 17 18",
  "10 12 14 19 20",
  "9  5  13 25 21",
  "8  6  4  24 22",
  "7  1  2  3  23",
]);
const { size } = problem.board;

function cellAt(row: number, column: number): number {
  return (row - 1) * size + (column - 1);
}

/** `from` から空いているマスを通って `to` までなぞり、`placed` を置くことを言う。 */
function describeTraceRoute(
  from: number,
  placed: readonly number[],
  to: number,
): string {
  return `${from}から空いているマスを${placed.length}つ通って\n${to}までなぞると${placed.join("と")}を置けます`;
}

const steps: readonly NumberSnakeTutorialStep[] = [
  {
    message: {
      headline: "空いているマスを押すと数字を置けます",
      detail: "1と3の間のこのマスを押して\n2を置きます",
    },
    introducedRuleId: null,
    numbers: [2],
    operation: "press",
    mark: { type: "answer", cellIndices: [cellAt(5, 3)] },
    spotlitCellIndices: [cellAt(5, 2), cellAt(5, 3), cellAt(5, 4)],
    redirection: {
      headline: "ここでは2を置きます",
      detail: "1と3の間のこのマスを押します",
    },
    mistakeHeadline: null,
  },
  {
    message: {
      headline: "続く数字が縦・横・斜めのどれかで\n隣り合うように入れます",
      detail: "4と6の両方と隣り合うマスに\n5を置きます",
    },
    introducedRuleId: "adjacent",
    numbers: [5],
    operation: "press",
    mark: null,
    spotlitCellIndices: [],
    redirection: {
      headline: "ここでは5を置きます",
      detail: "4と6の両方と隣り合うマスを\n探して押します",
    },
    mistakeHeadline: null,
  },
  {
    message: {
      headline:
        "数字のあるマスから空いているマスへ\nなぞると続く数字を順に置けます",
      detail: describeTraceRoute(6, [7, 8], 9),
    },
    introducedRuleId: "trace",
    numbers: [7, 8],
    operation: "trace",
    mark: { type: "destination", cellIndices: [cellAt(3, 1)] },
    spotlitCellIndices: [],
    redirection: {
      headline: "指を離さずになぞります",
      detail: describeTraceRoute(6, [7, 8], 9),
    },
    mistakeHeadline: "ここに7を置くと\n8を入れるマスが無くなります",
  },
  {
    message: {
      headline: "全部のマスに数字を1つずつ入れます",
      detail:
        "印のある2つのマスの片方に11を置きます\nもう片方にも数字が入るように選びます",
    },
    introducedRuleId: "fill",
    numbers: [11],
    operation: "press",
    mark: {
      type: "candidates",
      cellIndices: [cellAt(1, 1), cellAt(1, 2)],
    },
    spotlitCellIndices: [
      cellAt(1, 1),
      cellAt(1, 2),
      cellAt(2, 1),
      cellAt(2, 2),
    ],
    redirection: {
      headline: "ここでは11を置きます",
      detail: "印のある2つのマスのうち\nもう片方にも数字が入る方を押します",
    },
    mistakeHeadline: "ここに11を置くと\n左上の角に入る数字が無くなります",
  },
  {
    message: {
      headline:
        "数字が2つ以上続けて抜けている所は\n次に見えている数字まで\nつながるように入れます",
      detail: "印のある2つのマスのうち\n15を挟んで16につながる方に14を置きます",
    },
    introducedRuleId: "gap",
    numbers: [14],
    operation: "press",
    mark: {
      type: "candidates",
      cellIndices: [cellAt(2, 3), cellAt(4, 4)],
    },
    spotlitCellIndices: [
      cellAt(1, 3),
      cellAt(2, 3),
      cellAt(3, 3),
      cellAt(4, 4),
    ],
    redirection: {
      headline: "ここでは14を置きます",
      detail: "印のある2つのマスのうち\n15を挟んで16につながる方を押します",
    },
    mistakeHeadline: "ここに14を置くと\n15だけでは16までつながりません",
  },
];

function startNumberSnakeTutorial(): NumberSnakeTutorialBoardState {
  return {
    session: createNumberSnakeSession(problem, 0),
    moveCount: 0,
    placedCellIndex: null,
  };
}

function getNumberSnakeTutorialGoal(): NumberSnakeTutorialBoardState {
  const start = startNumberSnakeTutorial();
  return {
    ...start,
    session: { ...start.session, puzzleState: solution, selectedNumber: null },
  };
}

function applyAction(
  session: NumberSnakeSession,
  action: NumberSnakeTutorialAction,
): NumberSnakeSession {
  switch (action.type) {
    case "press":
      return pressNumberSnakeSessionCell(session, action.cellIndex, 0);
    case "select":
      return selectNumberSnakeSessionNumber(session, action.number);
    case "beginTrace":
      return beginNumberSnakeSessionTrace(session, action.cellIndices, 0);
    case "extendTrace":
      return extendNumberSnakeSessionTrace(session, action.cellIndices, 0);
    case "endTrace":
      return endNumberSnakeSessionTrace(session);
  }
}

function isStepDone(
  { numbers }: NumberSnakeTutorialStep,
  { puzzleState }: NumberSnakeSession,
): boolean {
  return numbers.every(
    (number) => puzzleState[solution.indexOf(number)] === number,
  );
}

type CellChange = {
  cellIndex: number;
  before: number | null;
  after: number | null;
};

function listCellChanges(
  before: NumberSnakeNumbers,
  after: NumberSnakeNumbers,
): CellChange[] {
  return after.flatMap((number, cellIndex) => {
    const previous = before[cellIndex] ?? null;
    return number === previous
      ? []
      : [{ cellIndex, before: previous, after: number }];
  });
}

function listMissingStepNumbers(
  { numbers }: NumberSnakeTutorialStep,
  { puzzleState }: NumberSnakeSession,
): readonly number[] {
  return numbers.filter((number) => !puzzleState.includes(number));
}

/** 手順の数字を、手順の操作で置くか、外すか、選ぶ操作だけを受け付ける。ほかの数字を動かすと、手順の所が決まらなくなる。 */
function isStepAction(
  step: NumberSnakeTutorialStep,
  session: NumberSnakeSession,
  action: NumberSnakeTutorialAction,
  changes: readonly CellChange[],
): boolean {
  const { numbers, operation, mark } = step;
  if (action.type === "endTrace") {
    return true;
  }
  if (action.type === "select") {
    return action.number === listMissingStepNumbers(step, session)[0];
  }
  const traces = action.type !== "press";
  if (traces && operation !== "trace") {
    return false;
  }
  const selectableCellIndices =
    mark === null || mark.type === "destination" ? null : mark.cellIndices;
  const keepsStep = changes.every(
    ({ cellIndex, before, after }) =>
      [before, after].every(
        (number) => number === null || numbers.includes(number),
      ) &&
      (selectableCellIndices?.includes(cellIndex) ?? true),
  );
  // なぞる手順では、指で押すことは間違えた数字を外すのにだけ使う。なぞれないキーボードでは、押して置くことも受け付ける。
  return (
    keepsStep &&
    (traces ||
      (changes.length > 0 &&
        (operation === "press" ||
          action.source === "keyboard" ||
          changes.every(({ after }) => after === null))))
  );
}

type PlacedLink = Extract<NumberSnakeLink, { cellIndices: unknown }>;

function listSeparatedLinks(numbers: NumberSnakeNumbers): PlacedLink[] {
  return listNumberSnakeLinks(size, numbers).filter(
    (link): link is PlacedLink => link.state === "separated",
  );
}

function performNumberSnakeTutorialAction(
  { step }: NumberSnakeTutorialSituation,
  state: NumberSnakeTutorialBoardState,
  action: NumberSnakeTutorialAction,
): { state: NumberSnakeTutorialBoardState; outcome: TutorialMoveOutcome } {
  const session = applyAction(state.session, action);
  const changes = listCellChanges(
    state.session.puzzleState,
    session.puzzleState,
  );
  if (
    session === state.session ||
    (step !== null && !isStepAction(step, state.session, action, changes))
  ) {
    return { state, outcome: "ignored" };
  }

  const placed = changes
    .filter(({ after }) => after !== null)
    .toSorted((left, right) => (left.after ?? 0) - (right.after ?? 0))
    .at(-1);
  const next: NumberSnakeTutorialBoardState = {
    session,
    moveCount: state.moveCount + 1,
    placedCellIndex:
      changes.length === 0
        ? state.placedCellIndex
        : (placed?.cellIndex ?? null),
  };
  if (session.status === "cleared") {
    return { state: next, outcome: "solved" };
  }
  if (listSeparatedLinks(session.puzzleState).length > 0) {
    return { state: next, outcome: "violated" };
  }
  if (step !== null && isStepDone(step, session)) {
    // なぞり終えた指が次の手順の数字まで置かないよう、なぞりはここで終える。
    return {
      state: { ...next, session: endNumberSnakeSessionTrace(session) },
      outcome: "stepped",
    };
  }
  return { state: next, outcome: "continued" };
}

function isMistaken(numbers: NumberSnakeNumbers, cellIndex: number): boolean {
  const number = numbers[cellIndex] ?? null;
  return number !== null && number !== solution[cellIndex];
}

type Violation = { link: PlacedLink; fixCellIndex: number };

/** 離れている2つの数字と、そのうち外して直す方のマス。最後に置いた数字の組を先に言う。 */
function findViolation({
  session: { puzzleState },
  placedCellIndex,
}: NumberSnakeTutorialBoardState): Violation | null {
  const violations = listSeparatedLinks(puzzleState).flatMap(
    (link): Violation[] => {
      const mistaken = link.cellIndices.filter((cellIndex) =>
        isMistaken(puzzleState, cellIndex),
      );
      const fixCellIndex =
        mistaken.find((cellIndex) => cellIndex === placedCellIndex) ??
        mistaken[0];
      return fixCellIndex === undefined ? [] : [{ link, fixCellIndex }];
    },
  );
  return (
    violations.find(({ link: { cellIndices } }) =>
      cellIndices.some((cellIndex) => cellIndex === placedCellIndex),
    ) ??
    violations[0] ??
    null
  );
}

export function findNumberSnakeTutorialViolationFixCellIndex(
  boardState: NumberSnakeTutorialBoardState,
): number | null {
  return findViolation(boardState)?.fixCellIndex ?? null;
}

function describeRemoval(number: number | null | undefined): string {
  return `${number}を押すと外れます`;
}

export type NumberSnakeTutorialMistake = {
  /** 外して直す数字のマス。 */
  cellIndex: number;
  /** 起きたことがわかる、盤面の所。 */
  reasonCellIndices: readonly number[];
  message: TutorialMessage;
};

/** 続く数字は離れていないが、このままでは解き終えられなくなった置き方と、そのわけ。 */
export function findNumberSnakeTutorialMistake(
  { step }: NumberSnakeTutorialSituation,
  {
    session: { puzzleState, trace },
    placedCellIndex,
  }: NumberSnakeTutorialBoardState,
): NumberSnakeTutorialMistake | null {
  if (trace !== null) {
    return null;
  }
  const mistakenCellIndices = puzzleState.flatMap((_, cellIndex) =>
    isMistaken(puzzleState, cellIndex) ? [cellIndex] : [],
  );
  const cellIndex =
    mistakenCellIndices.find((mistaken) => mistaken === placedCellIndex) ??
    mistakenCellIndices[0];
  if (cellIndex === undefined) {
    return null;
  }
  const detail = describeRemoval(puzzleState[cellIndex]);
  if (step !== null) {
    return step.mistakeHeadline === null
      ? null
      : {
          cellIndex,
          reasonCellIndices: step.spotlitCellIndices,
          message: { headline: step.mistakeHeadline, detail },
        };
  }
  const deadEnd = findDeadEnd(puzzleState);
  return (
    deadEnd && {
      cellIndex,
      reasonCellIndices: [...deadEnd.cellIndices, cellIndex],
      message: { headline: deadEnd.headline, detail },
    }
  );
}

/** 手順で次に置く数字の、答えのマス。 */
export function getNumberSnakeTutorialStepCellIndex(
  step: NumberSnakeTutorialStep,
  { session }: NumberSnakeTutorialBoardState,
): number | null {
  const [number] = listMissingStepNumbers(step, session);
  return number === undefined ? null : solution.indexOf(number);
}

function getTraceEndNumber({ numbers }: NumberSnakeTutorialStep): number {
  return (numbers.at(-1) ?? 0) + 1;
}

/** なぞる手順で、置いてある続きの数字から着く数字まで、これからなぞるマス。 */
export function listNumberSnakeTutorialTraceCellIndices(
  step: NumberSnakeTutorialStep,
  { session }: NumberSnakeTutorialBoardState,
): readonly number[] {
  const [next] = listMissingStepNumbers(step, session);
  if (step.operation !== "trace" || next === undefined) {
    return [];
  }
  return Array.from(
    { length: getTraceEndNumber(step) - next + 2 },
    (_, index) => solution.indexOf(next - 1 + index),
  );
}

/** 言うことがなぞる指の下で替わらないよう、なぞっている間に置いた数字は、まだ置いていない数字に数える。 */
function describeRemainingTrace(
  step: NumberSnakeTutorialStep,
  { session }: NumberSnakeTutorialBoardState,
): string | null {
  const traced = session.trace?.stops.filter(({ placed }) => placed) ?? [];
  const missing = step.numbers.filter(
    (candidate) =>
      !session.puzzleState.includes(candidate) ||
      traced.some(({ number }) => number === candidate),
  );
  return missing[0] === undefined
    ? null
    : describeTraceRoute(missing[0] - 1, missing, getTraceEndNumber(step));
}

/** 手順の一言。途中まで置いてあれば、そこから先ですることを言う。 */
export function getNumberSnakeTutorialStepMessage(
  step: NumberSnakeTutorialStep,
  boardState: NumberSnakeTutorialBoardState,
): TutorialMessage {
  return step.operation === "trace"
    ? {
        ...step.message,
        detail: describeRemainingTrace(step, boardState) ?? step.message.detail,
      }
    : step.message;
}

/** 受け付けなかった操作。`empty-trace` は数字のあるマスだけを通ったなぞり、`other-trace` は手順に無い数字を置こうとしたなぞり。 */
export type NumberSnakeTutorialRefusal =
  | "press"
  | "empty-trace"
  | "other-trace";

/** 手順に無い操作に返す一言。 */
export function getNumberSnakeTutorialRedirection(
  step: NumberSnakeTutorialStep,
  boardState: NumberSnakeTutorialBoardState,
  refusal: NumberSnakeTutorialRefusal,
): TutorialMessage {
  if (step.operation !== "trace") {
    return step.redirection;
  }
  const headlines = {
    press: step.redirection.headline,
    "empty-trace": "空いているマスをなぞると数字を置けます",
    "other-trace": `ここでは${step.numbers.join("と")}を置きます`,
  } as const satisfies Record<NumberSnakeTutorialRefusal, string>;
  return {
    headline: headlines[refusal],
    detail: describeRemainingTrace(step, boardState) ?? step.redirection.detail,
  };
}

/** 間違えた数字を外すまでの間に、ほかの所を操作したときに返す一言。 */
export function describeNumberSnakeTutorialFixFirst(
  { session: { puzzleState } }: NumberSnakeTutorialBoardState,
  fixCellIndex: number,
  reason: string,
): TutorialMessage {
  return {
    headline: `先に${puzzleState[fixCellIndex]}を押して外します`,
    detail: reason,
  };
}

/** 盤面の数字を変える操作か。 */
export function changesNumberSnakeTutorialNumbers(
  { session }: NumberSnakeTutorialBoardState,
  action: NumberSnakeTutorialAction,
): boolean {
  return applyAction(session, action).puzzleState !== session.puzzleState;
}

/** なぞっている間で、まだ何も置いていないか。 */
export function hasNumberSnakeTutorialEmptyTrace({
  session: { trace },
}: NumberSnakeTutorialBoardState): boolean {
  return trace !== null && !trace.recorded;
}

function describeNumberSnakeTutorialViolation(
  _: NumberSnakeTutorialSituation,
  boardState: NumberSnakeTutorialBoardState,
): TutorialMessage {
  const violation = findViolation(boardState);
  const number = violation?.link.number ?? 1;
  return {
    headline: `${number}と${number + 1}が離れています`,
    detail: violation
      ? describeRemoval(boardState.session.puzzleState[violation.fixCellIndex])
      : null,
  };
}

export type NumberSnakeTutorialDeduction = {
  number: number;
  cellIndex: number;
} & (
  | { type: "between"; before: number; after: number }
  /** `place` は角の呼び名。 */
  | { type: "corner"; place: string }
);

type Reach = {
  number: number;
  before: number;
  after: number;
  cellIndices: readonly number[];
};

/** まだ置いていない数字ごとの、前後の見えている数字の両方から届くマス。 */
function listReaches(numbers: NumberSnakeNumbers): Reach[] {
  const cellsByNumber = listNumberSnakeCellsByNumber(numbers);
  return listUnplacedNumberSnakeNumbers(numbers).flatMap((number) => {
    const { before, after } = findSurroundingNumberSnakeNumbers(
      numbers,
      number,
    );
    if (before === null || after === null) {
      return [];
    }
    const cellIndices = numbers.flatMap((current, cellIndex) => {
      const reachable = [before, after].every(
        (other) =>
          getNumberSnakeCellDistance(
            size,
            cellIndex,
            cellsByNumber.get(other) ?? cellIndex,
          ) <= Math.abs(other - number),
      );
      return current === null && reachable ? [cellIndex] : [];
    });
    return [{ number, before, after, cellIndices }];
  });
}

const corners = [
  { place: "左上の角", cellIndex: cellAt(1, 1) },
  { place: "右上の角", cellIndex: cellAt(1, size) },
  { place: "左下の角", cellIndex: cellAt(size, 1) },
  { place: "右下の角", cellIndex: cellAt(size, size) },
] as const;

/** 前後の見えている数字から入るマスが1つだけの数字と、入る数字が1つだけの角を、この順に挙げる。 */
export function deduceNumberSnakeTutorialNumbers(
  numbers: NumberSnakeNumbers,
): NumberSnakeTutorialDeduction[] {
  const reaches = listReaches(numbers);
  const between = reaches.flatMap(
    ({
      number,
      before,
      after,
      cellIndices,
    }): NumberSnakeTutorialDeduction[] => {
      const [cellIndex] = cellIndices;
      return cellIndices.length === 1 && cellIndex !== undefined
        ? [{ type: "between", number, cellIndex, before, after }]
        : [];
    },
  );
  const corner = corners.flatMap(
    ({ place, cellIndex }): NumberSnakeTutorialDeduction[] => {
      const [reach, ...others] = reaches.filter(({ cellIndices }) =>
        cellIndices.includes(cellIndex),
      );
      return reach && others.length === 0
        ? [{ type: "corner", number: reach.number, cellIndex, place }]
        : [];
    },
  );
  return [...between, ...corner];
}

type DeadEnd = { headline: string; cellIndices: readonly number[] };

/**
 * 伝えた読みで決まる所をたどって、入るマスの無い数字か、入る数字の無いマスが出たときの、そのわけ。
 * わけは、たどる前の盤面 `shown` に見えている数字で言う。
 */
function findDeadEnd(
  numbers: NumberSnakeNumbers,
  shown: NumberSnakeNumbers = numbers,
): DeadEnd | null {
  const reaches = listReaches(numbers);
  const leftCellIndex = numbers.findIndex(
    (number, cellIndex) =>
      number === null &&
      !reaches.some(({ cellIndices }) => cellIndices.includes(cellIndex)),
  );
  if (leftCellIndex >= 0) {
    return {
      headline: "このままでは空いたまま\n残るマスができます",
      cellIndices: [leftCellIndex],
    };
  }
  const unreachable = reaches.find(
    ({ cellIndices }) => cellIndices.length === 0,
  );
  if (unreachable) {
    const { before, after } = findSurroundingNumberSnakeNumbers(
      shown,
      unreachable.number,
    );
    return {
      headline: `このままでは${before}と${after}が\nつながりません`,
      cellIndices: [before, after].map((number) => shown.indexOf(number)),
    };
  }
  const [deduction] = deduceNumberSnakeTutorialNumbers(numbers);
  return deduction
    ? findDeadEnd(numbers.with(deduction.cellIndex, deduction.number), shown)
    : null;
}

export type NumberSnakeTutorialHint = {
  message: TutorialMessage;
} & (
  | { type: "select"; number: number }
  | {
      type: "place";
      cellIndex: number;
      reasonCellIndices: readonly number[];
    }
);

/** 次に決まる数字を、まだ選んでいなければ選ぶことから、選んであれば置くマスとそのわけを、1つずつ示す。 */
export function findNumberSnakeTutorialHint({
  session: { puzzleState, selectedNumber },
}: NumberSnakeTutorialBoardState): NumberSnakeTutorialHint | null {
  const deductions = deduceNumberSnakeTutorialNumbers(puzzleState);
  const deduction =
    deductions.find(({ number }) => number === selectedNumber) ?? deductions[0];
  if (!deduction) {
    return null;
  }
  const { number, cellIndex } = deduction;
  if (number !== selectedNumber) {
    return {
      type: "select",
      number,
      message: {
        headline: `次は${number}を置けます`,
        detail: `盤面の下に並んだ数字から\n${number}を押して選びます`,
      },
    };
  }
  return {
    type: "place",
    cellIndex,
    reasonCellIndices:
      deduction.type === "between"
        ? [deduction.before, deduction.after].map((other) =>
            puzzleState.indexOf(other),
          )
        : [],
    message:
      deduction.type === "between"
        ? {
            headline: `${deduction.before}と${deduction.after}の間の${number}は\nこのマスにだけ置けます`,
            detail: `このマスを押して${number}を置きます`,
          }
        : {
            headline: `${deduction.place}に入る数字は\n${number}だけです`,
            detail: `空いたまま残らないように\nこのマスを押して${number}を置きます`,
          },
  };
}

const hiddenCellIndices = problem.board.givens.flatMap((number, cellIndex) =>
  number === null ? [cellIndex] : [],
);

export const NUMBER_SNAKE_TUTORIAL_PROGRESS_STEP_COUNT =
  hiddenCellIndices.length;

export function getNumberSnakeTutorialProgressRatio({
  session: { puzzleState },
}: NumberSnakeTutorialBoardState): number {
  const placedCount = hiddenCellIndices.filter(
    (cellIndex) => puzzleState[cellIndex] === solution[cellIndex],
  ).length;
  return placedCount / NUMBER_SNAKE_TUTORIAL_PROGRESS_STEP_COUNT;
}

export const numberSnakeTutorial: Tutorial<
  NumberSnakeTutorialRuleId,
  NumberSnakeTutorialStep,
  NumberSnakeTutorialBoardState,
  NumberSnakeTutorialAction
> = {
  intro: {
    purpose: "数字を順につないで\n1本の道にするパズルです",
    goalCaption: "1から25までを順に隣り合わせて\n全部のマスを埋めると完成です",
  },
  rules: [
    {
      id: "adjacent",
      label: "続く数字が縦・横・斜めのどれかで隣り合うように入れます",
    },
    {
      id: "trace",
      label: "数字のあるマスから空いているマスへなぞると続く数字を順に置けます",
    },
    { id: "fill", label: "全部のマスに数字を1つずつ入れます" },
    {
      id: "gap",
      label:
        "数字が2つ以上続けて抜けている所は次に見えている数字までつながるように入れます",
    },
  ],
  steps,
  freePlay: {
    headline: "残りの数字もつないでみましょう",
    detail: "盤面の下に並んだ数字を押すと\n次に置く数字を選べます",
  },
  completion: {
    home: {
      headline: "完成です",
      detail:
        "本番では抜けている数字が少ない所から\n置いていくと進めやすくなります",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: startNumberSnakeTutorial,
  goal: getNumberSnakeTutorialGoal,
  perform: performNumberSnakeTutorialAction,
  describeViolation: describeNumberSnakeTutorialViolation,
};

export const _private = { solution };
