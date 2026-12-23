import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleLine,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  listFleetPuzzleLineCells,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  findFleetPuzzleRuleViolations,
  isFleetPuzzleSolved,
} from "@/games/fleet-puzzle/puzzle/rules";
import {
  type FleetPuzzleStroke,
  fillFleetPuzzleLineWater,
  paintFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type FleetPuzzleTutorialRuleId = "straight" | "apart" | "clue" | "fleet";

export type FleetPuzzleTutorialAction =
  | { type: "stroke"; stroke: FleetPuzzleStroke }
  | { type: "fill-line"; line: FleetPuzzleLine };

export type FleetPuzzleTutorialStep =
  TutorialStep<FleetPuzzleTutorialRuleId> & {
    goal:
      | {
          type: "decide-cells";
          /** `targetCellIndices` より多いときは、どれかを自分で選ばせる手順。 */
          markedCellIndices: readonly number[];
          targetCellIndices: readonly number[];
          targetMark: Exclude<FleetPuzzleMark, null>;
        }
      | { type: "fill-line"; line: FleetPuzzleLine };
  };

export type FleetPuzzleTutorialSituation = TutorialSituation<
  FleetPuzzleTutorialRuleId,
  FleetPuzzleTutorialStep
>;

export type FleetPuzzleTutorialHint = {
  cellIndex: number;
  message: TutorialMessage;
};

/**
 * ```text
 *   始まり    解
 *   22212     22212
 * 4 .M...   4 ###.#
 * 1 .....   1 ....#
 * 1 ..~..   1 .#~..
 * 0 .....   0 .....
 * 3 .....   3 #.##.
 * ```
 */
export const fleetPuzzleTutorialBoard = parseFleetPuzzleBoard(
  "5x5|32211|41103|22212|.M..........~............",
);

const solutionShipCells: readonly number[] = [0, 1, 2, 4, 9, 11, 20, 22, 23];

function cellAt(row: number, column: number): number {
  return (row - 1) * fleetPuzzleTutorialBoard.size + (column - 1);
}

/**
 * - 操作: 見えている船の途中の両どなりに船を置く。いちばん上の行にあるので、縦には続かない。
 * - 離れ方: 右端の斜め下は海。考えずに1回だけ押すと船になり、くっつく。
 * - 数字: まん中の列の2つのマスのうち、上は、0の行にある。
 * - 一覧: いちばん上の行の残り1マスは、続けて置くと4マスの船になるので、離れた右端に決まる。
 * 手を離した後に残る4つは、船のまわりの海・一覧の残り・行と列の数字で、上から順に決まる。
 */
const steps: readonly FleetPuzzleTutorialStep[] = [
  {
    message: {
      headline: "船は縦か横にまっすぐ並んでいます",
      detail:
        "見えている四角は船の途中です\n両どなりのマスを押して船を置きます",
    },
    introducedRuleId: "straight",
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(1, 1), cellAt(1, 3)],
      targetCellIndices: [cellAt(1, 1), cellAt(1, 3)],
      targetMark: "ship",
    },
  },
  {
    message: {
      headline: "船どうしは斜めにも離れています",
      detail:
        "このマスを船か海に決めます\n押すたびに船・海・空白の順に変わります",
    },
    introducedRuleId: "apart",
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(2, 4)],
      targetCellIndices: [cellAt(2, 4)],
      targetMark: "water",
    },
  },
  {
    message: {
      headline:
        "左と上の数字にはその行や列にある\n船のマスの数が書かれています",
      detail:
        "まん中の列の残りの1マスを\n左の数字も見てこの2つのマスから選びます",
    },
    introducedRuleId: "clue",
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(4, 3), cellAt(5, 3)],
      targetCellIndices: [cellAt(5, 3)],
      targetMark: "ship",
    },
  },
  {
    message: {
      headline:
        "船の数が合った数字を押すと\nその行や列の残りの空白が海になります",
      detail: null,
    },
    introducedRuleId: null,
    goal: { type: "fill-line", line: { axis: "column", index: 2 } },
  },
  {
    message: {
      headline: "盤面の下の一覧にある船を\n全部見つけます",
      detail:
        "いちばん長い船は3マスです\nいちばん上の行の残りの1マスを選びます",
    },
    introducedRuleId: "fleet",
    goal: {
      type: "decide-cells",
      markedCellIndices: [cellAt(1, 4), cellAt(1, 5)],
      targetCellIndices: [cellAt(1, 5)],
      targetMark: "ship",
    },
  },
];

const bottomRowHint: TutorialMessage = {
  headline: "いちばん下の行の数字は3です",
  detail: "3マスの船はもう見つけたので\n3マス続かないように置きます",
};

/** 上から順に置いていくと、伝えたルールで1つずつ決まる。 */
const remainingShips: readonly FleetPuzzleTutorialHint[] = [
  {
    cellIndex: cellAt(2, 5),
    message: {
      headline: "上から2行目の数字は1です",
      detail: "3マスの船のまわりは海なので\nこのマスが船です",
    },
  },
  { cellIndex: cellAt(5, 1), message: bottomRowHint },
  { cellIndex: cellAt(5, 4), message: bottomRowHint },
  {
    cellIndex: cellAt(3, 2),
    message: {
      headline: "左から2列目の数字は2です",
      detail: "0の行と船のまわりは海なので\nこのマスが船です",
    },
  },
];

function applyAction(
  marks: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): FleetPuzzleMarks {
  return action.type === "stroke"
    ? paintFleetPuzzleStroke(fleetPuzzleTutorialBoard, marks, action.stroke)
    : fillFleetPuzzleLineWater(fleetPuzzleTutorialBoard, marks, action.line);
}

function listChangedCells(
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
): number[] {
  return after.flatMap((mark, cellIndex) =>
    mark === before[cellIndex] ? [] : [cellIndex],
  );
}

function isInSolution(cellIndex: number): boolean {
  return solutionShipCells.includes(cellIndex);
}

/** 決まりに反した船のうち、解に無いもの。解の船と反し合うときに、直す方を選ぶ。 */
export function findFleetPuzzleTutorialFixCell(
  marks: FleetPuzzleMarks,
): number | null {
  const { touchingPairs, overfilledLines, overlongRuns, surplusShips } =
    findFleetPuzzleRuleViolations(fleetPuzzleTutorialBoard, marks);
  const involved = [
    ...touchingPairs.flat(),
    ...overlongRuns.flat(),
    ...surplusShips.flat(),
    ...overfilledLines.flatMap((line) =>
      listFleetPuzzleLineCells(fleetPuzzleTutorialBoard.size, line),
    ),
  ];
  return (
    involved.find(
      (cellIndex) => marks[cellIndex] === "ship" && !isInSolution(cellIndex),
    ) ?? null
  );
}

function isStepDone(
  { goal }: FleetPuzzleTutorialStep,
  marks: FleetPuzzleMarks,
): boolean {
  return goal.type === "fill-line"
    ? listFleetPuzzleLineCells(fleetPuzzleTutorialBoard.size, goal.line).every(
        (cellIndex) => marks[cellIndex] !== null,
      )
    : goal.targetCellIndices.every(
        (cellIndex) => marks[cellIndex] === goal.targetMark,
      );
}

/** 違反が残る間は、ほかの所へ進ませず、直すマスだけを受け付ける。 */
function acceptsAction(
  { goal }: FleetPuzzleTutorialStep,
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): boolean {
  if (goal.type === "fill-line") {
    return (
      action.type === "fill-line" &&
      action.line.axis === goal.line.axis &&
      action.line.index === goal.line.index
    );
  }
  const fixCell = findFleetPuzzleTutorialFixCell(before);
  const accepted = fixCell === null ? goal.markedCellIndices : [fixCell];
  return listChangedCells(before, after).every((cellIndex) =>
    accepted.includes(cellIndex),
  );
}

function hasViolation(marks: FleetPuzzleMarks): boolean {
  return Object.values(
    findFleetPuzzleRuleViolations(fleetPuzzleTutorialBoard, marks),
  ).some((found) => found.length > 0);
}

function performFleetPuzzleTutorialAction(
  { step }: FleetPuzzleTutorialSituation,
  marks: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): { state: FleetPuzzleMarks; outcome: TutorialMoveOutcome } {
  const next = applyAction(marks, action);
  if (
    next === marks ||
    (step !== null && !acceptsAction(step, marks, next, action))
  ) {
    return { state: marks, outcome: "ignored" };
  }
  if (isFleetPuzzleSolved(fleetPuzzleTutorialBoard, next)) {
    return { state: next, outcome: "solved" };
  }
  if (hasViolation(next)) {
    return { state: next, outcome: "violated" };
  }
  return {
    state: next,
    outcome: step !== null && isStepDone(step, next) ? "stepped" : "continued",
  };
}

const lineNames = { row: "上から", column: "左から" } as const;
const lineUnits = { row: "行目", column: "列目" } as const;

function describeLine({ axis, index }: FleetPuzzleLine): string {
  return `${lineNames[axis]}${index + 1}${lineUnits[axis]}`;
}

function describeFleetPuzzleTutorialViolation(
  _: FleetPuzzleTutorialSituation,
  marks: FleetPuzzleMarks,
): TutorialMessage {
  const { touchingPairs, overfilledLines, overlongRuns, surplusShips } =
    findFleetPuzzleRuleViolations(fleetPuzzleTutorialBoard, marks);
  const detail = "印のマスを押すと海になります";
  const [overlongRun] = overlongRuns;
  if (overlongRun !== undefined) {
    return {
      headline: `${overlongRun.length}マスの船は一覧にありません`,
      detail,
    };
  }
  if (touchingPairs.length > 0) {
    return { headline: "船がくっついています", detail };
  }
  const [overfilledLine] = overfilledLines;
  if (overfilledLine !== undefined) {
    return {
      headline: `${describeLine(overfilledLine)}の船が\n数字より多くなっています`,
      detail,
    };
  }
  return {
    headline: `${surplusShips[0]?.length ?? 1}マスの船が\n一覧より多くなっています`,
    detail,
  };
}

/** 船を置く手順で、押しすぎて海にしたマス。 */
export function findFleetPuzzleTutorialCorrection(
  step: FleetPuzzleTutorialStep | null,
  marks: FleetPuzzleMarks,
): FleetPuzzleTutorialHint | null {
  if (step?.goal.type !== "decide-cells" || step.goal.targetMark !== "ship") {
    return null;
  }
  const cellIndex = step.goal.targetCellIndices.find(
    (target) => marks[target] === "water",
  );
  return cellIndex === undefined
    ? null
    : {
        cellIndex,
        message: {
          headline: "船のマスが海に変わりました",
          detail: "あと2回押すと空白から船に変わります",
        },
      };
}

/** 手順で次に押すマス。 */
export function listFleetPuzzleTutorialStepCells(
  step: FleetPuzzleTutorialStep | null,
  marks: FleetPuzzleMarks,
): readonly number[] {
  if (step?.goal.type !== "decide-cells") {
    return [];
  }
  const { markedCellIndices, targetCellIndices, targetMark } = step.goal;
  return markedCellIndices.filter(
    (cellIndex) =>
      !(
        targetCellIndices.includes(cellIndex) && marks[cellIndex] === targetMark
      ),
  );
}

/** 違うマスに置いた船があれば先にそれを、無ければ次に船と決まるマスを示す。 */
export function findFleetPuzzleTutorialHint(
  marks: FleetPuzzleMarks,
): FleetPuzzleTutorialHint | null {
  const misplacedIndex = marks.findIndex(
    (mark, cellIndex) => mark === "ship" && !isInSolution(cellIndex),
  );
  if (misplacedIndex >= 0) {
    return {
      cellIndex: misplacedIndex,
      message: {
        headline: "このマスは海です",
        detail: "このマスを押すと海になります",
      },
    };
  }
  const next = remainingShips.find(
    ({ cellIndex }) => marks[cellIndex] !== "ship",
  );
  if (next === undefined) {
    return null;
  }
  return marks[next.cellIndex] === "water"
    ? {
        ...next,
        message: {
          ...next.message,
          detail: "このマスをあと2回押すと船になります",
        },
      }
    : next;
}

const initialMarks = createInitialFleetPuzzleMarks(fleetPuzzleTutorialBoard);

export const FLEET_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT =
  solutionShipCells.length;

export function getFleetPuzzleTutorialProgressRatio(
  marks: FleetPuzzleMarks,
): number {
  return (
    solutionShipCells.filter((cellIndex) => marks[cellIndex] === "ship")
      .length / solutionShipCells.length
  );
}

export const fleetPuzzleTutorial: Tutorial<
  FleetPuzzleTutorialRuleId,
  FleetPuzzleTutorialStep,
  FleetPuzzleMarks,
  FleetPuzzleTutorialAction
> = {
  intro: {
    purpose: "海に隠れた船を数字から推理して全部見つけるパズルです",
    goalCaption: "一覧の船が全部見つかり\n数字も全部合っています",
  },
  rules: [
    {
      id: "clue",
      label: "左と上の数字にはその行や列にある船のマスの数が書かれています",
    },
    { id: "fleet", label: "盤面の下の一覧にある船を全部見つけます" },
    { id: "straight", label: "船は縦か横にまっすぐ並んでいます" },
    { id: "apart", label: "船どうしは縦にも横にも斜めにも離れています" },
  ],
  steps,
  freePlay: {
    headline: "残りの船も見つけてみましょう",
    detail: "見つけた船には一覧で印が付きます",
  },
  completion: {
    home: {
      headline: "全部見つかりました",
      detail: "本番はもっと広い海です\n船を置き直さないほど高評価です",
    },
    play: {
      headline: "全部見つかりました",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: () => initialMarks,
  goal: () =>
    initialMarks.map((mark, cellIndex) =>
      isInSolution(cellIndex) ? "ship" : mark,
    ),
  perform: performFleetPuzzleTutorialAction,
  describeViolation: describeFleetPuzzleTutorialViolation,
};

export const _private = { solutionShipCells };
