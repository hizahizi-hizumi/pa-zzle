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
  getLineConnectHeldGrip,
  getLineConnectShownLines,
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
  haveSameLineConnectCells,
  isLineConnectPathConnected,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import type { LineConnectTraceStep } from "@/games/line-connect/puzzle/transitions";
import type {
  Tutorial,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type LineConnectTutorialRuleId = "connect" | "cover";

export type LineConnectTutorialAction =
  | { type: "begin"; cell: number }
  | { type: "trace"; step: LineConnectTraceStep }
  | { type: "end" }
  | { type: "cancel" }
  | { type: "move"; direction: LineConnectDirection }
  | { type: "release" };

/** この手順でつなぐ線。答えの線の道筋をなぞらせる。 */
export type LineConnectTutorialStep =
  TutorialStep<LineConnectTutorialRuleId> & { line: number };

export type LineConnectTutorialBoardState = {
  drawing: LineConnectDrawing;
  blockedStep: { id: number; cell: number | null } | null;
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

const solution: LineConnectLines = [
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
    drawing: { lines: solution, stroke: null, selection: null },
    blockedStep: null,
  };
}

function operate(
  drawing: LineConnectDrawing,
  action: LineConnectTutorialAction,
): LineConnectDrawingChange {
  switch (action.type) {
    case "begin":
      return {
        drawing: beginLineConnectStroke(board, drawing, action.cell),
        blockedStep: null,
      };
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

function isPathOnRoute(
  path: readonly number[],
  route: readonly number[],
): boolean {
  return [route, route.toReversed()].some((cells) =>
    path.every((cell, index) => cells[index] === cell),
  );
}

/** 手順の間は、ほかの線を持つことと、手順の線が答えの道筋から外れることを受けない。 */
function followsStep(
  { line }: LineConnectTutorialStep,
  before: LineConnectDrawing,
  after: LineConnectDrawing,
): boolean {
  const held = getLineConnectHeldGrip(after);
  const linesBefore = getLineConnectShownLines(board, before);
  const linesAfter = getLineConnectShownLines(board, after);
  return (
    (held === null ||
      (held.line === line && isPathOnRoute(held.path, solution[line]!))) &&
    linesAfter.every((path, index) =>
      index === line
        ? isPathOnRoute(path, solution[line]!)
        : haveSameLineConnectCells(path, linesBefore[index]!),
    )
  );
}

function judge(
  { step }: LineConnectTutorialSituation,
  { lines }: LineConnectDrawing,
): TutorialMoveOutcome {
  if (step !== null) {
    return isLineConnectPathConnected(board, step.line, lines[step.line]!)
      ? "stepped"
      : "continued";
  }
  if (isLineConnectSolved(board, lines)) {
    return "solved";
  }
  return listLineConnectLeftoverCells(board, lines).length > 0
    ? "violated"
    : "continued";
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
        ...state,
        blockedStep: {
          id: (state.blockedStep?.id ?? 0) + 1,
          cell: blockedStep.cell,
        },
      },
      outcome: "continued",
    };
  }
  if (
    drawing === state.drawing ||
    (situation.step !== null &&
      !followsStep(situation.step, state.drawing, drawing))
  ) {
    return { state, outcome: "ignored" };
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
  const covered = new Set([
    ...getLineConnectShownLines(board, drawing).flat(),
    ...(getLineConnectHeldGrip(drawing)?.path ?? []),
  ]);
  return solution[step.line]!.filter((cell) => !covered.has(cell));
}

export function countLineConnectTutorialConnectedLines({
  drawing: { lines },
}: LineConnectTutorialBoardState): number {
  return lines.filter((path, line) =>
    isLineConnectPathConnected(board, line, path),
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
      detail: "線を引き直して空いたマスも通します",
    };
  },
};

export const _private = { solution };
