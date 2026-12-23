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
  type LineConnectDrawing,
  type LineConnectDrawingChange,
  moveLineConnectSelection,
  releaseLineConnectSelection,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import {
  findLineConnectDrawingNotice,
  type LineConnectNotice,
} from "@/games/line-connect/puzzle/drawing-notice";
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
  | { type: "trace"; steps: readonly BoardTraceStep[] }
  | { type: "end" }
  | { type: "cancel" }
  | { type: "move"; direction: LineConnectDirection }
  | { type: "release" };

/** この手順でつなぐ線。答えの線の道筋をなぞらせる。 */
export type LineConnectTutorialStep =
  TutorialStep<LineConnectTutorialRuleId> & { line: number };

export type LineConnectTutorialNotice = { id: number } & LineConnectNotice;

export type LineConnectTutorialBoardState = {
  drawing: LineConnectDrawing;
  notice: LineConnectTutorialNotice | null;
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
  return { drawing: createLineConnectDrawing(board), notice: null };
}

function goal(): LineConnectTutorialBoardState {
  return {
    drawing: {
      lines: solution.map(createConnectedLineConnectLine),
      bastings: [],
      stroke: null,
      selectedCell: null,
    },
    notice: null,
  };
}

type LineConnectTutorialStroke =
  | Exclude<LineConnectTutorialAction, { type: "trace" }>
  | { type: "trace"; step: BoardTraceStep };

function operate(
  drawing: LineConnectDrawing,
  stroke: LineConnectTutorialStroke,
): LineConnectDrawingChange {
  switch (stroke.type) {
    case "begin":
      return {
        drawing: beginLineConnectStroke(drawing, stroke.cell),
        blockedStep: null,
      };
    case "trace":
      return traceLineConnectStroke(board, drawing, stroke.step);
    case "end":
      return endLineConnectStroke(board, drawing);
    case "cancel":
      return { drawing: cancelLineConnectStroke(drawing), blockedStep: null };
    case "move":
      return moveLineConnectSelection(board, drawing, stroke.direction);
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

/** 手順から外れる変化は受けず、`null` を返す。離すのを受けないときは、なぞりだけを取り消す。 */
function operateInSituation(
  { step }: LineConnectTutorialSituation,
  drawing: LineConnectDrawing,
  stroke: LineConnectTutorialStroke,
): LineConnectDrawingChange | null {
  const change = operate(drawing, stroke);
  if (step === null || followsStep(step, drawing, change.drawing)) {
    return change;
  }
  return stroke.type === "end"
    ? { drawing: cancelLineConnectStroke(drawing), blockedStep: null }
    : null;
}

function perform(
  situation: LineConnectTutorialSituation,
  state: LineConnectTutorialBoardState,
  action: LineConnectTutorialAction,
): { state: LineConnectTutorialBoardState; outcome: TutorialMoveOutcome } {
  const strokes: readonly LineConnectTutorialStroke[] =
    action.type === "trace"
      ? action.steps.map((step) => ({ type: "trace", step }))
      : [action];
  const change = strokes.reduce(
    function operateNext(
      current: LineConnectDrawingChange,
      stroke,
    ): LineConnectDrawingChange {
      const next = operateInSituation(situation, current.drawing, stroke);
      return next === null
        ? current
        : {
            drawing: next.drawing,
            blockedStep: next.blockedStep ?? current.blockedStep,
          };
    },
    { drawing: state.drawing, blockedStep: null },
  );
  if (change.drawing === state.drawing && change.blockedStep === null) {
    return { state, outcome: "ignored" };
  }
  const notice = findLineConnectDrawingNotice(board, state.drawing, change);
  return {
    state: {
      drawing: change.drawing,
      notice:
        notice === null
          ? state.notice
          : { id: (state.notice?.id ?? 0) + 1, ...notice },
    },
    outcome: judge(situation, change.drawing),
  };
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
