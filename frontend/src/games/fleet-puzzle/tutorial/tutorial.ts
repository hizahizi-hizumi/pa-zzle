import {
  createInitialFleetPuzzleMarks,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  type FleetPuzzleRuleViolations,
  findFleetPuzzleRuleViolations,
  isFleetPuzzleSolved,
} from "@/games/fleet-puzzle/puzzle/rules";
import {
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

export type FleetPuzzleTutorialRuleId = "straight" | "fleet" | "clue" | "apart";

export type FleetPuzzleTutorialAction =
  | { type: "stroke"; cellIndices: readonly number[] }
  | { type: "fill-line"; line: FleetPuzzleLine };

export type FleetPuzzleTutorialStep =
  TutorialStep<FleetPuzzleTutorialRuleId> & {
    goal:
      | { type: "place-ships"; cellIndices: readonly number[] }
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
 *   21211     21211
 * 4 .M...   4 ###.#
 * 0 .....   0 .....
 * 0 .....   0 .....
 * 3 .....   3 #.##.
 * 0 .....   0 .....
 * ```
 */
export const fleetPuzzleTutorialBoard = parseFleetPuzzleBoard(
  "5x5|3211|40030|21211|.M.......................",
);

const solutionShipCells: readonly number[] = [0, 1, 2, 4, 15, 17, 18];

const steps: readonly FleetPuzzleTutorialStep[] = [
  {
    message: {
      headline: "見えているのは船の途中です\n船は両どなりへ続きます",
      detail: "左と右のマスを押して船にします",
    },
    introducedRuleId: "straight",
    goal: { type: "place-ships", cellIndices: [0, 2] },
  },
  {
    message: {
      headline: "いちばん長い船は3マスなので\nこの船はもう続きません",
      detail: "いちばん上の行の船は4マスです\n残りの1マスは右端です",
    },
    introducedRuleId: "fleet",
    goal: { type: "place-ships", cellIndices: [4] },
  },
  {
    message: {
      headline: "数字はその行や列にある船のマスの数です",
      detail: "1の列はもうそろいました\n数字を押すと残りが海になります",
    },
    introducedRuleId: "clue",
    goal: { type: "fill-line", line: { axis: "column", index: 1 } },
  },
];

const hintMessages: ReadonlyMap<number, TutorialMessage> = new Map([
  [
    15,
    {
      headline: "左端の列にはもう1マス船があります",
      detail: "3の行と交わるマスです",
    },
  ],
  [
    17,
    {
      headline: "まん中の列にはもう1マス船があります",
      detail: "3の行と交わるマスです",
    },
  ],
  [
    18,
    {
      headline: "3の行にはもう1マス船があります",
      detail: "残っている2マスの船はとなりへ続きます",
    },
  ],
]);

function applyAction(
  marks: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): FleetPuzzleMarks {
  return action.type === "stroke"
    ? paintFleetPuzzleStroke(
        fleetPuzzleTutorialBoard,
        marks,
        action.cellIndices,
      )
    : fillFleetPuzzleLineWater(fleetPuzzleTutorialBoard, marks, action.line);
}

function hasViolation(violations: FleetPuzzleRuleViolations): boolean {
  return Object.values(violations).some((found) => found.length > 0);
}

function followStep(
  { goal }: FleetPuzzleTutorialStep,
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): TutorialMoveOutcome {
  if (goal.type === "fill-line") {
    const pressed =
      action.type === "fill-line" &&
      action.line.axis === goal.line.axis &&
      action.line.index === goal.line.index;
    return pressed ? "stepped" : "ignored";
  }

  const fits = after.every(
    (mark, cellIndex) =>
      mark === before[cellIndex] ||
      (mark === "ship" && goal.cellIndices.includes(cellIndex)),
  );
  if (!fits) {
    return "ignored";
  }
  return goal.cellIndices.every((cellIndex) => after[cellIndex] === "ship")
    ? "stepped"
    : "continued";
}

function performFleetPuzzleTutorialAction(
  { step }: FleetPuzzleTutorialSituation,
  marks: FleetPuzzleMarks,
  action: FleetPuzzleTutorialAction,
): { state: FleetPuzzleMarks; outcome: TutorialMoveOutcome } {
  const next = applyAction(marks, action);
  if (next === marks) {
    return { state: marks, outcome: "ignored" };
  }
  if (step !== null) {
    return { state: next, outcome: followStep(step, marks, next, action) };
  }
  if (isFleetPuzzleSolved(fleetPuzzleTutorialBoard, next)) {
    return { state: next, outcome: "solved" };
  }
  return {
    state: next,
    outcome: hasViolation(
      findFleetPuzzleRuleViolations(fleetPuzzleTutorialBoard, next),
    )
      ? "violated"
      : "continued",
  };
}

function describeFleetPuzzleTutorialViolation(
  _: FleetPuzzleTutorialSituation,
  marks: FleetPuzzleMarks,
): TutorialMessage {
  const { touchingCellIndices, overfilledLines } =
    findFleetPuzzleRuleViolations(fleetPuzzleTutorialBoard, marks);
  if (touchingCellIndices.length > 0) {
    return {
      headline: "船がくっついています",
      detail: "船どうしは斜めにも離します",
    };
  }
  if (overfilledLines.length > 0) {
    return {
      headline: "船が数字より多くなっています",
      detail: "船のマスを押すと海になります",
    };
  }
  return {
    headline: "一覧に無い船ができています",
    detail: "船の長さと数を一覧に合わせます",
  };
}

/** 違うマスに置いた船があれば先にそれを、無ければ次に船と決まるマスを示す。 */
export function findFleetPuzzleTutorialHint(
  marks: FleetPuzzleMarks,
): FleetPuzzleTutorialHint | null {
  const misplacedIndex = marks.findIndex(
    (mark, cellIndex) =>
      mark === "ship" && !solutionShipCells.includes(cellIndex),
  );
  if (misplacedIndex >= 0) {
    return {
      cellIndex: misplacedIndex,
      message: {
        headline: "このマスは海です",
        detail: "行と列の数字をもう一度見比べます",
      },
    };
  }
  for (const [cellIndex, message] of hintMessages) {
    if (marks[cellIndex] !== "ship") {
      return { cellIndex, message };
    }
  }
  return null;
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
    purpose: "海に隠れた船を推理して全部見つけるパズルです",
    goalCaption: "一覧の船が全部見つかり\n数字も全部合っています",
  },
  rules: [
    { id: "straight", label: "船は縦か横にまっすぐ続きます" },
    { id: "fleet", label: "船の長さと数は一覧のとおりです" },
    { id: "clue", label: "数字はその行や列にある船のマスの数です" },
    { id: "apart", label: "船どうしは斜めにもくっつきません" },
  ],
  steps,
  freePlay: {
    headline: "残りの船も見つけてみましょう",
    detail: "船どうしは斜めにもくっつきません",
  },
  completion: {
    home: {
      headline: "全部見つかりました",
      detail: "本番はもっと広い海です",
    },
    play: {
      headline: "全部見つかりました",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: () => initialMarks,
  goal: () =>
    initialMarks.map((mark, cellIndex) =>
      solutionShipCells.includes(cellIndex) ? "ship" : mark,
    ),
  perform: performFleetPuzzleTutorialAction,
  describeViolation: describeFleetPuzzleTutorialViolation,
};
