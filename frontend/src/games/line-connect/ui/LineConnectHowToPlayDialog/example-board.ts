import type { BoardTraceStep } from "@/games/board-finger-trace";
import { haveSameLineConnectBastings } from "@/games/line-connect/puzzle/basting";
import {
  findLineConnectTerminalLine,
  getLineConnectNeighborCell,
  type LineConnectBoard,
  type LineConnectDirection,
  lineConnectDirections,
} from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  findLineConnectHeldHead,
  getLineConnectShownBastings,
  getLineConnectShownLines,
  type LineConnectDrawing,
  type LineConnectThreads,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import {
  findLineConnectDrawingNotice,
  type LineConnectNotice,
} from "@/games/line-connect/puzzle/drawing-notice";
import { listLineConnectLeftoverCells } from "@/games/line-connect/puzzle/rules";
import {
  findLineConnectRoute,
  haveSameLineConnectLines,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import {
  beginLineConnectSessionStroke,
  cancelLineConnectSessionStroke,
  endLineConnectSessionStroke,
  type LineConnectSession,
  type LineConnectSessionChange,
  moveLineConnectSessionSelection,
  releaseLineConnectSessionSelection,
  traceLineConnectSessionStroke,
} from "@/games/line-connect/session/session";
import type {
  LineConnectHowToPlayExample,
  LineConnectHowToPlayHint,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import {
  createStrokedLineConnectSession,
  HOW_TO_PLAY_OPERATED_AT,
  strokeLineConnectSession,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/stroke-session";

/** 画面に見えている糸と、握っているか選んでいる端。 */
type ShownThreads = LineConnectThreads & { head: number | null };

export type LineConnectExampleBoard = {
  session: LineConnectSession;
  hints: readonly LineConnectHowToPlayHint[];
  /** 手がかりどおりに進めたときの姿。最初の姿から順に並ぶ。 */
  hintStates: readonly ShownThreads[];
  hintStep: number;
  /** 直前の操作の知らせ。姿も選びも変わらない操作では、前のまま残す。 */
  lastNotice: LineConnectNotice | null;
};

export type LineConnectExampleOperation =
  | { kind: "begin"; cell: number }
  | { kind: "trace"; steps: readonly BoardTraceStep[] }
  | { kind: "end" }
  | { kind: "cancel" }
  | { kind: "move"; direction: LineConnectDirection }
  | { kind: "release" };

function getBoard({ problem }: LineConnectSession): LineConnectBoard {
  return problem.board;
}

function getShownThreads(session: LineConnectSession): ShownThreads {
  const board = getBoard(session);
  const { puzzleState } = session;
  return {
    lines: getLineConnectShownLines(board, puzzleState),
    bastings: getLineConnectShownBastings(board, puzzleState),
    head: findLineConnectHeldHead(board, puzzleState)?.cell ?? null,
  };
}

function haveSameThreads(
  left: LineConnectThreads,
  right: LineConnectThreads,
): boolean {
  return (
    haveSameLineConnectLines(left.lines, right.lines) &&
    haveSameLineConnectBastings(left.bastings, right.bastings)
  );
}

function listHintStates(
  initial: LineConnectSession,
  hints: readonly LineConnectHowToPlayHint[],
): ShownThreads[] {
  const states = [getShownThreads(initial)];
  let session = initial;
  for (const hint of hints) {
    session = strokeLineConnectSession(
      session,
      typeof hint === "number"
        ? [hint]
        : [
            hint.traceFrom ?? getShownThreads(session).head ?? hint.traceTo,
            hint.traceTo,
          ],
    );
    states.push(getShownThreads(session));
  }
  return states;
}

export function createLineConnectExampleBoard({
  board,
  strokes,
  hints,
}: LineConnectHowToPlayExample): LineConnectExampleBoard {
  const session = createStrokedLineConnectSession(board, strokes);
  return {
    session,
    hints,
    hintStates: listHintStates(session, hints),
    hintStep: 0,
    lastNotice: null,
  };
}

function operate(
  session: LineConnectSession,
  operation: LineConnectExampleOperation,
): LineConnectSessionChange {
  switch (operation.kind) {
    case "begin":
      return {
        session: beginLineConnectSessionStroke(session, operation.cell),
        blockedStep: null,
      };
    case "trace":
      return traceLineConnectSessionStroke(
        session,
        operation.steps,
        HOW_TO_PLAY_OPERATED_AT,
      );
    case "end":
      return endLineConnectSessionStroke(session, HOW_TO_PLAY_OPERATED_AT);
    case "cancel":
      return {
        session: cancelLineConnectSessionStroke(session),
        blockedStep: null,
      };
    case "move":
      return moveLineConnectSessionSelection(
        session,
        operation.direction,
        HOW_TO_PLAY_OPERATED_AT,
      );
    case "release":
      return {
        session: releaseLineConnectSessionSelection(session),
        blockedStep: null,
      };
  }
}

/** 進んだ所より前の姿には戻さない。来た道を戻す手が、前の姿と同じ姿になるため。最初の姿に戻れば、最初から示す。 */
function findHintStep(
  { hintStates, hintStep }: LineConnectExampleBoard,
  shown: ShownThreads,
): number {
  const matching = hintStates.flatMap((state, step) =>
    step >= hintStep && haveSameThreads(state, shown) ? [{ state, step }] : [],
  );
  const reached = matching.find(({ state }) => state.head === shown.head);
  if (reached !== undefined) {
    return reached.step;
  }
  return haveSameThreads(hintStates[0]!, shown) ? 0 : hintStep;
}

export function operateLineConnectExample(
  example: LineConnectExampleBoard,
  operation: LineConnectExampleOperation,
): LineConnectExampleBoard {
  const { session: before } = example;
  const { session, blockedStep } = operate(before, operation);
  if (session === before && blockedStep === null) {
    return example;
  }
  const shown = getShownThreads(session);
  const notice = findLineConnectDrawingNotice(
    getBoard(session),
    before.puzzleState,
    { drawing: session.puzzleState, blockedStep },
  );
  // 弾かれた線の先端を押し直したときも、弾かれたことを言い終えて、また手がかりを出す。
  const reselected =
    shown.head !== getShownThreads(before).head || operation.kind === "begin";
  return {
    ...example,
    session,
    hintStep: findHintStep(example, shown),
    lastNotice: notice ?? (reselected ? null : example.lastNotice),
  };
}

export function isLineConnectExampleChanged({
  session,
  hintStates,
}: LineConnectExampleBoard): boolean {
  const shown = getShownThreads(session);
  const initial = hintStates[0]!;
  return !haveSameThreads(initial, shown) || initial.head !== shown.head;
}

export type LineConnectExampleHint = {
  cell: number;
  /** なぞって通るときの、なぞり始めるマス。押せばよいときは `null`。 */
  traceFrom: number | null;
};

export function findLineConnectExampleHint({
  session,
  hints,
  hintStates,
  hintStep,
  lastNotice,
}: LineConnectExampleBoard): LineConnectExampleHint | null {
  const hint = hints[hintStep];
  const expected = hintStates[hintStep]!;
  const shown = getShownThreads(session);
  if (
    hint === undefined ||
    lastNotice?.change === "blocked" ||
    !haveSameThreads(expected, shown)
  ) {
    return null;
  }
  if (typeof hint !== "number") {
    return { cell: hint.traceTo, traceFrom: hint.traceFrom ?? expected.head };
  }
  // 選ぶ所が違うと、押しても手がかりの手にならないので、先に選ぶ所を示す。
  const needsReselection =
    expected.head !== null && expected.head !== shown.head;
  return { cell: needsReselection ? expected.head! : hint, traceFrom: null };
}

export type LineConnectExampleCandidate = {
  cell: number;
  verdict: "allowed" | "disallowed";
};

/** 選んでいる線の先の隣にある丸へ、線を進められるか。丸だけを選び直した間は、引きかけの線の先から求め続ける。 */
export function listLineConnectExampleCandidates({
  session,
}: LineConnectExampleBoard): LineConnectExampleCandidate[] {
  const board = getBoard(session);
  const { lines, bastings, head } = getShownThreads(session);
  const looseTips = lines.flatMap((paths, line) =>
    findLineConnectRoute(board, lines, line) === null
      ? paths.flatMap((path) => path.slice(-1))
      : [],
  );
  const selectedTips =
    head !== null && (looseTips.includes(head) || looseTips.length === 0)
      ? [head]
      : looseTips;
  return selectedTips.flatMap((tip) =>
    listTipCandidates(board, { lines, bastings }, tip),
  );
}

function listTipCandidates(
  board: LineConnectBoard,
  { lines, bastings }: LineConnectThreads,
  head: number,
): LineConnectExampleCandidate[] {
  const drawing: LineConnectDrawing = beginLineConnectStroke(
    { lines, bastings, stroke: null, selectedCell: null },
    head,
  );
  return lineConnectDirections.flatMap(
    function judgeNeighbor(direction): LineConnectExampleCandidate[] {
      const cell = getLineConnectNeighborCell(board, head, direction);
      const line =
        cell === null ? null : findLineConnectTerminalLine(board, cell);
      if (cell === null || line === null) {
        return [];
      }
      const { drawing: traced, blockedStep } = traceLineConnectStroke(
        board,
        drawing,
        { from: head, to: cell, horizontalFirst: true },
      );
      if (blockedStep !== null) {
        return blockedStep.reason === "other-terminal"
          ? [{ cell, verdict: "disallowed" }]
          : [];
      }
      return findLineConnectRoute(board, traced.lines, line) === null
        ? []
        : [{ cell, verdict: "allowed" }];
    },
  );
}

function listConnectedLines(
  board: LineConnectBoard,
  lines: LineConnectLines,
): number[] {
  return lines.flatMap((_, line) =>
    findLineConnectRoute(board, lines, line) === null ? [] : [line],
  );
}

export function listLineConnectExampleConnectedLines({
  session,
}: LineConnectExampleBoard): number[] {
  return listConnectedLines(getBoard(session), getShownThreads(session).lines);
}

export function listLineConnectExampleInitiallyConnectedLines({
  session,
  hintStates,
}: LineConnectExampleBoard): number[] {
  return listConnectedLines(getBoard(session), hintStates[0]!.lines);
}

export function countLineConnectExampleLeftoverCells({
  session,
}: LineConnectExampleBoard): number {
  return listLineConnectLeftoverCells(
    getBoard(session),
    getShownThreads(session).lines,
  ).length;
}
