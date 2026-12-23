import type { BoardTraceStep } from "@/games/board-finger-trace";
import {
  type LineConnectBoard,
  type LineConnectDirection,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  cancelLineConnectStroke,
  createLineConnectDrawing,
  endLineConnectStroke,
  findLineConnectHeldHead,
  getLineConnectShownLines,
  type LineConnectBlockedStep,
  type LineConnectDrawing,
  type LineConnectDrawingChange,
  moveLineConnectSelection,
  releaseLineConnectSelection,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import {
  isLineConnectSolved,
  listLineConnectLeftoverCells,
} from "@/games/line-connect/puzzle/rules";
import {
  createConnectedLineConnectLine,
  findLineConnectRoute,
  haveSameLineConnectLine,
  type LineConnectLine,
} from "@/games/line-connect/puzzle/state";
import type {
  Tutorial,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type LineConnectTutorialRuleId = "connect" | "cover";

export type LineConnectTutorialAction =
  | { type: "begin"; cell: number }
  | { type: "trace"; step: BoardTraceStep }
  | { type: "end" }
  | { type: "cancel" }
  | { type: "move"; direction: LineConnectDirection }
  | { type: "release" };

/** この手順でつなぐ線。答えの線の道筋をなぞらせる。 */
export type LineConnectTutorialStep =
  TutorialStep<LineConnectTutorialRuleId> & { line: number };

export type LineConnectTutorialBoardState = {
  drawing: LineConnectDrawing;
  blockedStep: ({ id: number } & LineConnectBlockedStep) | null;
};

export type LineConnectTutorialSituation = TutorialSituation<
  LineConnectTutorialRuleId,
  LineConnectTutorialStep
>;

const board: LineConnectBoard = parseLineConnectBoard([
  "...A",
  "...B",
  "A.CC",
  "B...",
]);

const solution: readonly (readonly number[])[] = [
  [3, 2, 1, 0, 4, 8],
  [7, 6, 5, 9, 13, 12],
  [10, 14, 15, 11],
];

const steps: readonly LineConnectTutorialStep[] = [
  {
    message: {
      headline: "1の丸から\nもう1つの1の丸までなぞります",
      detail: null,
    },
    introducedRuleId: "connect",
    line: 0,
  },
  {
    message: {
      headline: "マスが余らないように\n遠回りしてつなぎます",
      detail: "近道でつなぐと下のマスが余ります",
    },
    introducedRuleId: "cover",
    line: 2,
  },
];

function start(): LineConnectTutorialBoardState {
  return { drawing: createLineConnectDrawing(board), blockedStep: null };
}

function goal(): LineConnectTutorialBoardState {
  return {
    drawing: {
      lines: solution.map(createConnectedLineConnectLine),
      stroke: null,
      selectedCell: null,
    },
    blockedStep: null,
  };
}

function operate(
  drawing: LineConnectDrawing,
  action: LineConnectTutorialAction,
): LineConnectDrawingChange {
  switch (action.type) {
    case "begin":
      return beginLineConnectStroke(board, drawing, action.cell);
    case "trace":
      return traceLineConnectStroke(board, drawing, action.step);
    case "end":
      return {
        drawing: endLineConnectStroke(board, drawing),
        blockedStep: null,
      };
    case "cancel":
      return { drawing: cancelLineConnectStroke(drawing), blockedStep: null };
    case "move":
      return moveLineConnectSelection(board, drawing, action.direction);
    case "release":
      return {
        drawing: releaseLineConnectSelection(drawing),
        blockedStep: null,
      };
  }
}

function isLineOnRoute(
  [startPath, goalPath]: LineConnectLine,
  route: readonly number[],
): boolean {
  const routeFromGoal = route.toReversed();
  return (
    startPath.every((cell, index) => route[index] === cell) &&
    goalPath.every((cell, index) => routeFromGoal[index] === cell)
  );
}

/** 手順の間は、ほかの線を持つことと、手順の線が答えの道筋から外れることを受けない。 */
function followsStep(
  { line }: LineConnectTutorialStep,
  before: LineConnectDrawing,
  after: LineConnectDrawing,
): boolean {
  const held = findLineConnectHeldHead(board, after);
  const linesBefore = getLineConnectShownLines(board, before);
  const linesAfter = getLineConnectShownLines(board, after);
  return (
    (held === null || held.line === line) &&
    linesAfter.every((shown, index) =>
      index === line
        ? isLineOnRoute(shown, solution[line]!)
        : haveSameLineConnectLine(shown, linesBefore[index]!),
    )
  );
}

function hasLeftoverCells({ lines }: LineConnectDrawing): boolean {
  return listLineConnectLeftoverCells(board, lines).length > 0;
}

function judge(
  { step }: LineConnectTutorialSituation,
  drawing: LineConnectDrawing,
): TutorialMoveOutcome {
  const { lines } = drawing;
  if (step !== null) {
    return findLineConnectRoute(board, lines, step.line) === null
      ? "continued"
      : "stepped";
  }
  if (isLineConnectSolved(board, lines)) {
    return "solved";
  }
  return hasLeftoverCells(drawing) ? "violated" : "continued";
}

function perform(
  situation: LineConnectTutorialSituation,
  state: LineConnectTutorialBoardState,
  action: LineConnectTutorialAction,
): { state: LineConnectTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { drawing, blockedStep } = operate(state.drawing, action);
  if (blockedStep !== null) {
    return {
      state: {
        drawing,
        blockedStep: {
          id: (state.blockedStep?.id ?? 0) + 1,
          ...blockedStep,
        },
      },
      outcome: hasLeftoverCells(drawing) ? "violated" : "continued",
    };
  }
  if (drawing === state.drawing) {
    return { state, outcome: "ignored" };
  }
  if (
    situation.step !== null &&
    !followsStep(situation.step, state.drawing, drawing)
  ) {
    return action.type === "end"
      ? {
          state: { ...state, drawing: cancelLineConnectStroke(state.drawing) },
          outcome: "continued",
        }
      : { state, outcome: "ignored" };
  }
  return { state: { ...state, drawing }, outcome: judge(situation, drawing) };
}

/** 手順の線がまだ通っていない、答えの道筋のマス。 */
export function getLineConnectTutorialMarkedCells(
  { step }: LineConnectTutorialSituation,
  { drawing }: LineConnectTutorialBoardState,
): number[] {
  if (step === null) {
    return [];
  }
  const held = findLineConnectHeldHead(board, drawing);
  const covered = new Set([
    ...getLineConnectShownLines(board, drawing).flat(2),
    ...(held === null ? [] : [held.cell]),
  ]);
  return solution[step.line]!.filter((cell) => !covered.has(cell));
}

export function countLineConnectTutorialConnectedLines({
  drawing: { lines },
}: LineConnectTutorialBoardState): number {
  return lines.filter(
    (_, line) => findLineConnectRoute(board, lines, line) !== null,
  ).length;
}

export const lineConnectTutorialBoard = board;

export const LINE_CONNECT_TUTORIAL_RECAP: readonly string[] = [
  "同じ数字の丸どうしを線でつなぎます",
  "すべてのマスを線で埋めます",
];

export const lineConnectTutorial: Tutorial<
  LineConnectTutorialRuleId,
  LineConnectTutorialStep,
  LineConnectTutorialBoardState,
  LineConnectTutorialAction
> = {
  intro: {
    purpose: "同じ数字の丸どうしを\n線でつなぐパズルです",
    goalCaption: "すべてのマスが線で埋まると完成です",
  },
  rules: [
    { id: "connect", label: "同じ数字の丸どうしを線でつなぎます" },
    { id: "cover", label: "すべてのマスを線で埋めます" },
  ],
  steps,
  freePlay: {
    headline: "残りの丸もつなぎましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "どの線を遠回りさせるかを考えると解けます",
    },
    play: { headline: "完成です", detail: "プレイ中の盤面と同じルールです" },
  },
  start,
  goal,
  perform,
  describeViolation() {
    return {
      headline: "空いたマスが残っています",
      detail: "線の途中から引き直して空いたマスも通します",
    };
  },
};

export const _private = { solution };
