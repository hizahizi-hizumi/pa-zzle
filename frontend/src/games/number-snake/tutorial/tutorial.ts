import type { NumberSnakeProblem } from "@/games/number-snake/problem/problem";
import {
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
  createNumberSnakeSession,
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

export type NumberSnakeTutorialRuleId = "fill" | "adjacent" | "select";

export type NumberSnakeTutorialAction =
  | { type: "press"; cellIndex: number }
  | { type: "select"; number: number };

/** 手順で終える操作。`place` は数字をマスへ置く、`select` は見えている数字を押して選ぶ。 */
type NumberSnakeTutorialGoalMove = {
  type: "place" | "select";
  number: number;
  cellIndex: number;
};

export type NumberSnakeTutorialStep =
  TutorialStep<NumberSnakeTutorialRuleId> & {
    move: NumberSnakeTutorialGoalMove;
    /** `false` なら、置く所を自分で探させる手順。 */
    marked: boolean;
    reasonCellIndices: readonly number[];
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
    "1  3  .  .",
    "16 .  .  6",
    "14 15 11 8",
    ".  .  9  .",
  ]),
};
const solution = parseNumberSnakeNumbers([
  "1  3  4  5",
  "16 2  7  6",
  "14 15 11 8",
  "13 12 9  10",
]);
const { size } = problem.board;

function cellAt(row: number, column: number): number {
  return (row - 1) * size + (column - 1);
}

/** 7を置くと、4の入るマスが1つに決まり、残りも続けて決まる。 */
const steps: readonly NumberSnakeTutorialStep[] = [
  {
    message: {
      headline: "続く数字は縦・横・斜めのどれかで\n隣り合います",
      detail: "1と3の両方の隣にある\nこのマスを押して2を置きます",
    },
    introducedRuleId: "adjacent",
    move: { type: "place", number: 2, cellIndex: cellAt(2, 2) },
    marked: true,
    reasonCellIndices: [cellAt(1, 1), cellAt(1, 2)],
  },
  {
    message: {
      headline: "決まる所から先に置けます",
      detail: "最初から見えている6を押して\nその先の7を選びます",
    },
    introducedRuleId: "select",
    move: { type: "select", number: 7, cellIndex: cellAt(2, 4) },
    marked: true,
    reasonCellIndices: [],
  },
  {
    message: {
      headline: "7は6と8の両方の隣に入ります",
      detail: "置けるマスを探して押します",
    },
    introducedRuleId: null,
    move: { type: "place", number: 7, cellIndex: cellAt(2, 3) },
    marked: false,
    reasonCellIndices: [],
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
  return action.type === "press"
    ? pressNumberSnakeSessionCell(session, action.cellIndex, 0)
    : selectNumberSnakeSessionNumber(session, action.number);
}

function isStepDone(
  { move }: NumberSnakeTutorialStep,
  session: NumberSnakeSession,
): boolean {
  return move.type === "place"
    ? session.puzzleState[move.cellIndex] === move.number
    : session.selectedNumber === move.number;
}

/** 手順の数字を置くか外すか選ぶ操作だけを受け付ける。ほかの数字を動かすと、手順の所が決まらなくなる。 */
function isStepAction(
  step: NumberSnakeTutorialStep,
  before: NumberSnakeSession,
  after: NumberSnakeSession,
  action: NumberSnakeTutorialAction,
): boolean {
  const { move } = step;
  if (move.type === "select") {
    return after.selectedNumber === move.number;
  }
  if (action.type === "select") {
    return action.number === move.number;
  }
  if (step.marked && action.cellIndex !== move.cellIndex) {
    return false;
  }
  return (
    after.puzzleState !== before.puzzleState &&
    [before, after].some(
      ({ puzzleState }) => puzzleState[action.cellIndex] === move.number,
    )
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
  if (
    session === state.session ||
    (step !== null && !isStepAction(step, state.session, session, action))
  ) {
    return { state, outcome: "ignored" };
  }

  const placed =
    action.type === "press" &&
    state.session.puzzleState[action.cellIndex] === null;
  const next: NumberSnakeTutorialBoardState = {
    session,
    moveCount: state.moveCount + 1,
    placedCellIndex: placed ? action.cellIndex : null,
  };
  if (session.status === "cleared") {
    return { state: next, outcome: "solved" };
  }
  if (listSeparatedLinks(session.puzzleState).length > 0) {
    return { state: next, outcome: "violated" };
  }
  return {
    state: next,
    outcome:
      step !== null && isStepDone(step, session) ? "stepped" : "continued",
  };
}

function isMistaken(numbers: NumberSnakeNumbers, cellIndex: number): boolean {
  const number = numbers[cellIndex] ?? null;
  return number !== null && number !== solution[cellIndex];
}

export function findNumberSnakeTutorialViolationFixCellIndex({
  session: { puzzleState },
  placedCellIndex,
}: NumberSnakeTutorialBoardState): number | null {
  const mistaken = listSeparatedLinks(puzzleState)
    .flatMap(({ cellIndices }) => cellIndices)
    .filter((cellIndex) => isMistaken(puzzleState, cellIndex));
  return (
    mistaken.find((cellIndex) => cellIndex === placedCellIndex) ??
    mistaken[0] ??
    null
  );
}

function describeNumberSnakeTutorialViolation(
  _situation: NumberSnakeTutorialSituation,
  state: NumberSnakeTutorialBoardState,
): TutorialMessage {
  const links = listSeparatedLinks(state.session.puzzleState);
  const shown =
    links.find(({ cellIndices }) =>
      cellIndices.some((cellIndex) => cellIndex === state.placedCellIndex),
    ) ?? links[0];
  const number = shown?.number ?? 1;
  const fixCellIndex = findNumberSnakeTutorialViolationFixCellIndex(state);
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
  before: number;
  after: number;
};

/** 前後の見えている数字の両方から届くマスが1つだけの数字を、小さい順に挙げる。 */
export function deduceNumberSnakeTutorialNumbers(
  numbers: NumberSnakeNumbers,
): NumberSnakeTutorialDeduction[] {
  const cellsByNumber = listNumberSnakeCellsByNumber(numbers);
  const placed = [...cellsByNumber.keys()].sort((left, right) => left - right);
  return listUnplacedNumberSnakeNumbers(numbers).flatMap(
    function deduceNumber(number) {
      const before = placed.findLast((other) => other < number);
      const after = placed.find((other) => other > number);
      if (before === undefined || after === undefined) {
        return [];
      }
      const candidates = numbers.flatMap((current, cellIndex) => {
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
      const [cellIndex] = candidates;
      return candidates.length === 1 && cellIndex !== undefined
        ? [{ number, cellIndex, before, after }]
        : [];
    },
  );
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
  const { number, cellIndex, before, after } = deduction;
  return {
    cellIndex,
    numberToSelect: number === selectedNumber ? null : number,
    reasonCellIndices: [before, after].map((other) =>
      puzzleState.indexOf(other),
    ),
    message: {
      headline: `${before}と${after}の間の${number}が入るマスは\n1つだけです`,
      detail:
        number === selectedNumber
          ? `このマスに${number}を置きます`
          : `下の${number}を選んでから\nこのマスに置きます`,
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
    purpose: "数字を順につないで1本の道にするパズルです",
    goalCaption: "1から16までが隣り合って\n全部のマスが埋まっています",
  },
  rules: [
    { id: "fill", label: "全部のマスに数字を1つずつ入れます" },
    {
      id: "adjacent",
      label: "続く数字は縦・横・斜めのどれかで隣り合います",
    },
    {
      id: "select",
      label: "最初から見えている数字を押すとその先の数字を選べます",
    },
  ],
  steps,
  freePlay: {
    headline: "残りの数字もつないでみましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番はもっと大きな盤面です\n速く解けるほど高評価です",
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
