import {
  areSameShikakuRectangles,
  getShikakuRectangleArea,
  listShikakuRectangleCellIndices,
  parseShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";
import {
  drawShikakuRectangle,
  drawShikakuRectangles,
  removeShikakuRectangleAt,
} from "@/games/shikaku/puzzle/transitions";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type ShikakuTutorialRuleId = "area" | "single-clue" | "cover";

export type ShikakuTutorialAction =
  | { type: "draw"; rectangle: ShikakuRectangle }
  | { type: "remove"; cellIndex: number };

export type ShikakuTutorialStep = TutorialStep<ShikakuTutorialRuleId> & {
  target: ShikakuRectangle;
};

export type ShikakuTutorialBoardState = {
  rectangles: readonly ShikakuDrawnRectangle[];
};

export type ShikakuTutorialSituation = TutorialSituation<
  ShikakuTutorialRuleId,
  ShikakuTutorialStep
>;

/**
 * ```text
 * 始まり  解
 * 6..4    AAAB
 * ....    AAAB
 * .4..    CCDB
 * ..2.    CCDB
 * ```
 */
export const shikakuTutorialBoard = parseShikakuBoard([
  "6..4",
  "....",
  ".4..",
  "..2.",
]);

const clue6Rectangle = { top: 0, left: 0, height: 2, width: 3 };
const rightEdgeRectangle = { top: 0, left: 3, height: 4, width: 1 };

const solution: readonly ShikakuRectangle[] = [
  clue6Rectangle,
  rightEdgeRectangle,
  { top: 2, left: 0, height: 2, width: 2 },
  { top: 2, left: 2, height: 2, width: 1 },
];

const steps: readonly ShikakuTutorialStep[] = [
  {
    message: {
      headline: "印から印までなぞって\n6マスの四角を引きます",
      detail: "数字は四角のマスの数です",
    },
    introducedRuleId: "area",
    target: clue6Rectangle,
  },
  {
    message: {
      headline: "どの四角にも数字は1つだけです",
      detail: "右端の4を縦に4マス引きます",
    },
    introducedRuleId: "single-clue",
    target: rightEdgeRectangle,
  },
];

function getOutcome(
  { step }: ShikakuTutorialSituation,
  rectangles: readonly ShikakuRectangle[],
): TutorialMoveOutcome {
  if (step !== null) {
    return "stepped";
  }
  if (isShikakuSolved(shikakuTutorialBoard, rectangles)) {
    return "solved";
  }
  return rectangles.every((rectangle) =>
    isShikakuRectangleFitting(shikakuTutorialBoard, rectangle),
  )
    ? "continued"
    : "violated";
}

function performShikakuTutorialAction(
  situation: ShikakuTutorialSituation,
  state: ShikakuTutorialBoardState,
  action: ShikakuTutorialAction,
): { state: ShikakuTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const followsStep =
    step === null ||
    (action.type === "draw" &&
      areSameShikakuRectangles(action.rectangle, step.target));
  const rectangles =
    action.type === "draw"
      ? drawShikakuRectangle(
          shikakuTutorialBoard,
          state.rectangles,
          action.rectangle,
        )
      : removeShikakuRectangleAt(
          shikakuTutorialBoard,
          state.rectangles,
          action.cellIndex,
        );
  return followsStep && rectangles !== state.rectangles
    ? { state: { rectangles }, outcome: getOutcome(situation, rectangles) }
    : { state, outcome: "ignored" };
}

function describeShikakuTutorialViolation(
  _: ShikakuTutorialSituation,
  { rectangles }: ShikakuTutorialBoardState,
): TutorialMessage {
  const violating = rectangles.findLast(
    (rectangle) => !isShikakuRectangleFitting(shikakuTutorialBoard, rectangle),
  );
  const clues =
    violating === undefined
      ? []
      : listShikakuRectangleCellIndices(
          shikakuTutorialBoard,
          violating,
        ).flatMap((cellIndex) => shikakuTutorialBoard.clues[cellIndex] ?? []);
  const [clue] = clues;
  if (violating === undefined || clue === undefined) {
    return {
      headline: "数字の無い四角ができています",
      detail: "どの四角にも数字を1つ入れます",
    };
  }
  if (clues.length > 1) {
    return {
      headline: `1つの四角に数字が${clues.length}つ入っています`,
      detail: "どの四角にも数字は1つだけです",
    };
  }
  return {
    headline: `${clue}の四角が${getShikakuRectangleArea(violating)}マスになっています`,
    detail: "数字と同じマスの数に引き直します",
  };
}

export const SHIKAKU_TUTORIAL_PROGRESS_STEP_COUNT = solution.length;

export function getShikakuTutorialProgressRatio({
  rectangles,
}: ShikakuTutorialBoardState): number {
  const placed = solution.filter((target) =>
    rectangles.some((rectangle) => areSameShikakuRectangles(rectangle, target)),
  );
  return placed.length / solution.length;
}

export const shikakuTutorial: Tutorial<
  ShikakuTutorialRuleId,
  ShikakuTutorialStep,
  ShikakuTutorialBoardState,
  ShikakuTutorialAction
> = {
  intro: {
    purpose: "線を引いて盤面を四角に切り分けるパズルです",
    goalCaption: "盤面が余りなく\n四角に切り分けられています",
  },
  rules: [
    { id: "area", label: "数字は四角のマスの数です" },
    { id: "single-clue", label: "どの四角にも数字は1つだけです" },
    { id: "cover", label: "盤面を余りなく切り分けます" },
  ],
  steps,
  freePlay: {
    headline: "残りも余りなく切り分けましょう",
    detail: "四角は押すと消えます",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番はもっと大きな盤面です",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start() {
    return { rectangles: [] };
  },
  goal() {
    return {
      rectangles: drawShikakuRectangles(shikakuTutorialBoard, solution),
    };
  },
  perform: performShikakuTutorialAction,
  describeViolation: describeShikakuTutorialViolation,
};
