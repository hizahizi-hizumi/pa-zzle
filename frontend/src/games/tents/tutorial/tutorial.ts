import {
  createEmptyTentsPlacements,
  parseTentsSolvedLayout,
  type TentsPlacement,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";
import {
  findTentsRuleViolations,
  hasTentsRuleViolation,
  isTentsSolved,
} from "@/games/tents/puzzle/rules";
import {
  getNextTentsPlacement,
  growTentsGrass,
  placeTentsPlacement,
  type TentsCycleDirection,
} from "@/games/tents/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type TentsTutorialRuleId = "pair" | "spacing" | "count";

export type TentsTutorialAction =
  | { type: "cycle"; cellIndex: number; direction: TentsCycleDirection }
  | { type: "place"; cellIndex: number; placement: TentsPlacement }
  | { type: "sweep"; cellIndices: readonly number[] };

export type TentsTutorialStep = TutorialStep<TentsTutorialRuleId> & {
  targetCellIndex: number;
};

type TentsTutorialSituation = TutorialSituation<
  TentsTutorialRuleId,
  TentsTutorialStep
>;

type TentsTutorialMove = {
  state: TentsPlacements;
  outcome: TutorialMoveOutcome;
};

/**
 * 手を離した後に残る2つは、左から2列目の数字で決まる。
 *
 * ```text
 *   0 2 0 2 1
 * 1 . . T A .
 * 1 . A . . T
 * 1 . T . . A
 * 1 . A T . .
 * 1 . . . A T
 * ```
 */
const { board, solution } = parseTentsSolvedLayout([
  "..TA.",
  ".A..T",
  ".T..A",
  ".AT..",
  "...AT",
]);

export const tentsTutorialBoard = board;

function cellAt(row: number, column: number): number {
  return (row - 1) * board.size + (column - 1);
}

const steps: readonly TentsTutorialStep[] = [
  {
    message: {
      headline: "木の隣を押してテントを張ります",
      detail: "どの木にも、上下左右のどこかに\nその木のテントを1つ張ります",
    },
    introducedRuleId: "pair",
    targetCellIndex: cellAt(3, 5),
  },
  {
    message: {
      headline: "テントどうしはくっつけません",
      detail:
        "右下の木の上は、今のテントにくっつきます\n空いている左に張ります",
    },
    introducedRuleId: "spacing",
    targetCellIndex: cellAt(5, 4),
  },
  {
    message: {
      headline: "外の数字は、その行や列に張る\nテントの数です",
      detail: "左から4列目の2は、あと1つ\n上の木の隣に張ります",
    },
    introducedRuleId: "count",
    targetCellIndex: cellAt(1, 4),
  },
];

function getActionPlacement(
  placements: TentsPlacements,
  action: Exclude<TentsTutorialAction, { type: "sweep" }>,
): TentsPlacement {
  return action.type === "place"
    ? action.placement
    : getNextTentsPlacement(
        placements[action.cellIndex] ?? null,
        action.direction,
      );
}

function perform(
  { step }: TentsTutorialSituation,
  state: TentsPlacements,
  action: TentsTutorialAction,
): TentsTutorialMove {
  const next =
    action.type === "sweep"
      ? growTentsGrass(board, state, action.cellIndices)
      : placeTentsPlacement(
          board,
          state,
          action.cellIndex,
          getActionPlacement(state, action),
        );
  const fitsStep = step === null || next[step.targetCellIndex] === "tent";
  if (next === state || !fitsStep) {
    return { state, outcome: "ignored" };
  }
  if (step !== null) {
    return { state: next, outcome: "stepped" };
  }
  if (isTentsSolved(board, next)) {
    return { state: next, outcome: "solved" };
  }
  return {
    state: next,
    outcome: hasTentsRuleViolation(findTentsRuleViolations(board, next))
      ? "violated"
      : "continued",
  };
}

function describeViolation(
  _: TentsTutorialSituation,
  state: TentsPlacements,
): TutorialMessage {
  const violations = findTentsRuleViolations(board, state);
  if (violations.touchingTentIndices.length > 0) {
    return {
      headline: "テントがくっついています",
      detail: "斜めにもくっつかないように離します",
    };
  }
  if (violations.treelessTentIndices.length > 0) {
    return {
      headline: "隣に木の無いテントがあります",
      detail: "テントは木の上下左右に張ります",
    };
  }
  if (violations.sameTreeTentIndices.length > 0) {
    return {
      headline: "1本の木にテントが2つあります",
      detail: "テントは木1本に1つだけ張ります",
    };
  }
  if (
    violations.overfilledRows.length > 0 ||
    violations.overfilledColumns.length > 0
  ) {
    return {
      headline: "数字よりテントが多くなっています",
      detail: "赤い数字の行や列から、テントを減らします",
    };
  }
  return {
    headline: "テントを張れない木があります",
    detail: "赤い木の上下左右を見直します",
  };
}

export const tentsTutorial: Tutorial<
  TentsTutorialRuleId,
  TentsTutorialStep,
  TentsPlacements,
  TentsTutorialAction
> = {
  intro: {
    purpose: "木1本につき1つずつ、テントを張るパズルです",
    goalCaption: "どの木にもテントが付けば完成です",
  },
  rules: [
    { id: "pair", label: "どの木にも、上下左右のどこかにテントを1つ張る" },
    { id: "spacing", label: "テントどうしは、斜めにもくっつけない" },
    { id: "count", label: "外の数字は、その行や列のテントの数" },
  ],
  steps,
  freePlay: {
    headline: "残りの木にもテントを張ります",
    detail: "左から2列目の2を見ます\n張ったテントをもう一度押すと草になります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "どの木にもテントが付きました",
    },
    play: {
      headline: "完成です",
      detail: "プレイに戻って、続きを解きます",
    },
  },
  start() {
    return createEmptyTentsPlacements(board);
  },
  goal() {
    return solution;
  },
  perform,
  describeViolation,
};
