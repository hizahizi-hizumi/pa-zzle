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

export type NumberSnakeTutorialRuleId = "adjacent" | "trace" | "fill";

export type NumberSnakeTutorialAction =
  | { type: "press"; cellIndex: number }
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
    ".  1  .  3",
    ".  .  .  16",
    "9  11 5  .",
    ".  .  13 .",
  ]),
};
const solution = parseNumberSnakeNumbers([
  "7  1  2  3",
  "8  6  4  16",
  "9  11 5  15",
  "10 12 13 14",
]);
const { size } = problem.board;

function cellAt(row: number, column: number): number {
  return (row - 1) * size + (column - 1);
}

const steps: readonly NumberSnakeTutorialStep[] = [
  {
    message: {
      headline: "空いているマスを押すと数字を置けます",
      detail: "1と3の間のこのマスに2を置きます",
    },
    introducedRuleId: null,
    numbers: [2],
    operation: "press",
    mark: { type: "answer", cellIndices: [cellAt(1, 3)] },
    spotlitCellIndices: [cellAt(1, 2), cellAt(1, 3), cellAt(1, 4)],
    redirection: {
      headline: "ここでは2を置きます",
      detail: "1と3の間のこのマスを押します",
    },
    mistakeHeadline: null,
  },
  {
    message: {
      headline: "続く数字は縦・横・斜めのどれかで\n隣り合います",
      detail: "3と5の両方の隣に4を置きます",
    },
    introducedRuleId: "adjacent",
    numbers: [4],
    operation: "press",
    mark: null,
    spotlitCellIndices: [],
    redirection: {
      headline: "ここでは4を置きます",
      detail: "3と5の両方の隣のマスを探して押します",
    },
    mistakeHeadline: null,
  },
  {
    message: {
      headline: "数字のあるマスからなぞると\n続く数字を順に置けます",
      detail: "5から印のある9までなぞります",
    },
    introducedRuleId: "trace",
    numbers: [6, 7, 8],
    operation: "trace",
    mark: { type: "destination", cellIndices: [cellAt(3, 1)] },
    spotlitCellIndices: [],
    redirection: {
      headline: "指を離さずになぞります",
      detail: "5から印のある9までつなぎます",
    },
    mistakeHeadline: "このままでは9につながりません",
  },
  {
    message: {
      headline: "全部のマスに数字が1つずつ入ります",
      detail: "左下の角が残らないように\n9と11の隣に10を置きます",
    },
    introducedRuleId: "fill",
    numbers: [10],
    operation: "press",
    mark: {
      type: "candidates",
      cellIndices: [cellAt(4, 1), cellAt(4, 2)],
    },
    spotlitCellIndices: [
      cellAt(3, 1),
      cellAt(3, 2),
      cellAt(4, 1),
      cellAt(4, 2),
    ],
    redirection: {
      headline: "ここでは10を置きます",
      detail: "印のある2つのマスから選びます",
    },
    mistakeHeadline: "左下の角に入る数字が無くなります",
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

function extendThrough(
  session: NumberSnakeSession,
  cellIndices: readonly number[],
): NumberSnakeSession {
  return cellIndices.reduce(
    (current, cellIndex) =>
      extendNumberSnakeSessionTrace(current, cellIndex, 0),
    session,
  );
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
    case "beginTrace": {
      const [startCellIndex, ...cellIndices] = action.cellIndices;
      return startCellIndex === undefined
        ? session
        : extendThrough(
            beginNumberSnakeSessionTrace(session, startCellIndex, 0),
            cellIndices,
          );
    }
    case "extendTrace":
      return extendThrough(session, action.cellIndices);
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

/** 手順の数字を、手順の操作で置くか、外すか、選ぶ操作だけを受け付ける。ほかの数字を動かすと、手順の所が決まらなくなる。 */
function isStepAction(
  { numbers, operation, mark }: NumberSnakeTutorialStep,
  action: NumberSnakeTutorialAction,
  changes: readonly CellChange[],
): boolean {
  if (action.type === "endTrace") {
    return true;
  }
  if (action.type === "select") {
    return numbers.includes(action.number);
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
  // なぞる手順では、押すことは間違えた数字を外すのにだけ使う。
  return (
    keepsStep &&
    (traces ||
      (changes.length > 0 &&
        (operation === "press" ||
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
    (step !== null && !isStepAction(step, action, changes))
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

/**
 * 離れた数字のうち、外して直す数字のマス。手を離した後は、離れた数字の入るはずのマスに違う数字があれば、
 * 外しても同じ所で離れるだけなので、先にそちらを外させる。
 */
export function findNumberSnakeTutorialViolationFixCellIndex(
  { step }: NumberSnakeTutorialSituation,
  { session: { puzzleState }, placedCellIndex }: NumberSnakeTutorialBoardState,
): number | null {
  const mistaken = listSeparatedLinks(puzzleState)
    .flatMap(({ cellIndices }) => cellIndices)
    .filter((cellIndex) => isMistaken(puzzleState, cellIndex));
  const separatedCellIndex =
    mistaken.find((cellIndex) => cellIndex === placedCellIndex) ??
    mistaken[0] ??
    null;
  if (step !== null || separatedCellIndex === null) {
    return separatedCellIndex;
  }
  const answerCellIndex = solution.indexOf(
    puzzleState[separatedCellIndex] ?? null,
  );
  return isMistaken(puzzleState, answerCellIndex)
    ? answerCellIndex
    : separatedCellIndex;
}

export type NumberSnakeTutorialMistake = {
  cellIndex: number;
  message: TutorialMessage;
};

/** 手を引く間に、続く数字は離れていないが答えと違うマスに置いた数字。後から置いた方から外させる。 */
export function findNumberSnakeTutorialStepMistake(
  { step }: NumberSnakeTutorialSituation,
  { session: { puzzleState, trace } }: NumberSnakeTutorialBoardState,
): NumberSnakeTutorialMistake | null {
  if (!step?.mistakeHeadline || trace !== null) {
    return null;
  }
  const number = step.numbers.findLast((candidate) => {
    const cellIndex = puzzleState.indexOf(candidate);
    return cellIndex >= 0 && isMistaken(puzzleState, cellIndex);
  });
  return number === undefined
    ? null
    : {
        cellIndex: puzzleState.indexOf(number),
        message: {
          headline: step.mistakeHeadline,
          detail: `${number}を押すと外れます`,
        },
      };
}

/** 手順で次に置く数字の、答えのマス。 */
export function getNumberSnakeTutorialStepCellIndex(
  { numbers }: NumberSnakeTutorialStep,
  { session: { puzzleState } }: NumberSnakeTutorialBoardState,
): number | null {
  const number = numbers.find((candidate) => !puzzleState.includes(candidate));
  return number === undefined ? null : solution.indexOf(number);
}

function describeNumberSnakeTutorialViolation(
  situation: NumberSnakeTutorialSituation,
  state: NumberSnakeTutorialBoardState,
): TutorialMessage {
  const links = listSeparatedLinks(state.session.puzzleState);
  const shown =
    links.find(({ cellIndices }) =>
      cellIndices.some((cellIndex) => cellIndex === state.placedCellIndex),
    ) ?? links[0];
  const number = shown?.number ?? 1;
  const fixCellIndex = findNumberSnakeTutorialViolationFixCellIndex(
    situation,
    state,
  );
  const fixNumber =
    fixCellIndex === null ? null : state.session.puzzleState[fixCellIndex];
  return {
    headline: `${number}と${number + 1}が離れています`,
    detail: fixNumber ? `${fixNumber}を押すと外れます` : null,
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

export type NumberSnakeTutorialHint = {
  cellIndex: number;
  /** 先に選ぶ数字。もう選んでいれば `null`。 */
  numberToSelect: number | null;
  reasonCellIndices: readonly number[];
  message: TutorialMessage;
};

export function findNumberSnakeTutorialHint({
  session: { puzzleState, selectedNumber },
}: NumberSnakeTutorialBoardState): NumberSnakeTutorialHint | null {
  const mistakenCellIndex = puzzleState.findIndex((_, cellIndex) =>
    isMistaken(puzzleState, cellIndex),
  );
  if (mistakenCellIndex >= 0) {
    return {
      cellIndex: mistakenCellIndex,
      numberToSelect: null,
      reasonCellIndices: [],
      message: {
        headline: `${puzzleState[mistakenCellIndex]}の入るマスはここではありません`,
        detail: "押すと外れます",
      },
    };
  }

  const deductions = deduceNumberSnakeTutorialNumbers(puzzleState);
  const deduction =
    deductions.find(({ number }) => number === selectedNumber) ?? deductions[0];
  if (!deduction) {
    return null;
  }
  const { number, cellIndex } = deduction;
  return {
    cellIndex,
    numberToSelect: number === selectedNumber ? null : number,
    reasonCellIndices:
      deduction.type === "between"
        ? [deduction.before, deduction.after].map((other) =>
            puzzleState.indexOf(other),
          )
        : [],
    message: {
      headline:
        deduction.type === "between"
          ? `${deduction.before}と${deduction.after}の間の${number}が入るマスは\n1つだけです`
          : `${deduction.place}に入る数字は\n${number}だけです`,
      detail:
        number === selectedNumber
          ? `このマスに${number}を置きます`
          : `並んだ数字から${number}を選んで\nこのマスに置きます`,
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
    goalCaption: "1から16までが隣り合って\n全部のマスが埋まっています",
  },
  rules: [
    {
      id: "adjacent",
      label: "続く数字は縦・横・斜めのどれかで隣り合います",
    },
    {
      id: "trace",
      label: "数字のあるマスからなぞると続く数字を順に置けます",
    },
    { id: "fill", label: "全部のマスに数字が1つずつ入ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの数字もつないでみましょう",
    detail: "並んだ数字を押すと\n置く数字を選べます",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番でも前後の数字が近い所から\n置いていくと進められます",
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
