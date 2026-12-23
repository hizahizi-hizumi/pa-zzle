import {
  countLoopPuzzleCellLines,
  type LoopPuzzleClueState,
} from "@/games/loop-puzzle/puzzle/clues";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleDots,
  findLoopPuzzleEdgeBetween,
  getLoopPuzzleEdgeDots,
  type LoopPuzzleGrid,
  listLoopPuzzleDotEdges,
} from "@/games/loop-puzzle/puzzle/grid";
import {
  getLoopPuzzleLineShape,
  listLoopPuzzleBranchingDots,
} from "@/games/loop-puzzle/puzzle/loop";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import {
  cycleLoopPuzzleEdge,
  moveLoopPuzzleStroke,
} from "@/games/loop-puzzle/puzzle/transitions";
import type { LoopPuzzleSession } from "@/games/loop-puzzle/session/session";
import type {
  LoopPuzzleFigureState,
  LoopPuzzleHowToPlayExample,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";

export function createLoopPuzzleExampleSession({
  board,
  edgeStates,
}: LoopPuzzleFigureState): LoopPuzzleSession {
  return {
    status: "playing",
    problem: { board },
    puzzleState: edgeStates,
    startedAt: 0,
    clearedAt: null,
    inputCount: 0,
    restartCount: 0,
    undoCount: 0,
    history: [],
    activeStroke: null,
  };
}

/** なぞりで変わった辺から、なぞりが着いた点を求めて、その点まで進める。 */
function followStroke({
  before,
  after,
}: {
  before: LoopPuzzleSession;
  after: LoopPuzzleSession;
}): LoopPuzzleSession["activeStroke"] {
  const { activeStroke, puzzleState } = before;
  const { board } = before.problem;
  const changedEdge = puzzleState.findIndex(
    (state, edge) => state !== after.puzzleState[edge],
  );
  const reachedDot = getLoopPuzzleEdgeDots(board, changedEdge).find(
    (dot) => dot !== activeStroke?.stroke.dots.at(-1),
  );
  return activeStroke === null || reachedDot === undefined
    ? null
    : {
        ...activeStroke,
        stroke: moveLoopPuzzleStroke(
          board,
          { edgeStates: puzzleState, stroke: activeStroke.stroke },
          reachedDot,
        ).stroke,
      };
}

/** 例は解き終える問題ではないので、輪ができても続けて触れるようにし、なぞりも続ける。 */
export function operateLoopPuzzleExample(
  session: LoopPuzzleSession,
  operate: (session: LoopPuzzleSession) => LoopPuzzleSession,
): LoopPuzzleSession {
  const next = operate(session);
  return next.status === "cleared"
    ? {
        ...next,
        status: "playing",
        clearedAt: null,
        activeStroke: followStroke({ before: session, after: next }),
      }
    : next;
}

function isSameEdgeStates(
  edgeStates: LoopPuzzleEdgeStates,
  other: LoopPuzzleEdgeStates,
): boolean {
  return edgeStates.every((state, edge) => state === other[edge]);
}

export function isLoopPuzzleExampleChanged(
  example: LoopPuzzleHowToPlayExample,
  edgeStates: LoopPuzzleEdgeStates,
): boolean {
  return !isSameEdgeStates(example.edgeStates, edgeStates);
}

/** 見せる手の途中の姿なら次に押す辺。そこから外れているか、手を終えていれば `null`。 */
export function findLoopPuzzleExampleHintEdge(
  { edgeStates: initialStates, hintEdges }: LoopPuzzleHowToPlayExample,
  edgeStates: LoopPuzzleEdgeStates,
): number | null {
  let expected = initialStates;
  for (const edge of hintEdges) {
    if (isSameEdgeStates(edgeStates, expected)) {
      return edge;
    }
    expected = cycleLoopPuzzleEdge(expected, edge, "forward");
  }
  return null;
}

export type LoopPuzzleExampleRule = "clue" | "path" | "loop";

export type LoopPuzzleExampleJudgement =
  | { verdict: "allowed" }
  | { verdict: "incomplete"; deadEnd?: true }
  | { verdict: "disallowed"; violation: LoopPuzzleExampleViolation };

export type LoopPuzzleExampleViolation = "over" | "branching" | "many-loops";

function judgeClues({
  board,
  edgeStates,
}: LoopPuzzleFigureState): LoopPuzzleExampleJudgement {
  const states = inspectLoopPuzzleBoard(board, edgeStates).clueStates.filter(
    (state): state is LoopPuzzleClueState => state !== null,
  );
  if (states.includes("over")) {
    return { verdict: "disallowed", violation: "over" };
  }
  return { verdict: states.includes("open") ? "incomplete" : "allowed" };
}

function judgePath({
  board,
  edgeStates,
}: LoopPuzzleFigureState): LoopPuzzleExampleJudgement {
  const shape = getLoopPuzzleLineShape(board, edgeStates);
  if (shape === "none") {
    return { verdict: "incomplete" };
  }
  if (shape !== "open") {
    return { verdict: "allowed" };
  }
  // 行き止まりは引いている途中にいつも出る姿で、本番も違反として示さない。
  return listLoopPuzzleBranchingDots(board, edgeStates).length > 0
    ? { verdict: "disallowed", violation: "branching" }
    : { verdict: "incomplete", deadEnd: true };
}

function judgeLoop({
  board,
  edgeStates,
}: LoopPuzzleFigureState): LoopPuzzleExampleJudgement {
  switch (getLoopPuzzleLineShape(board, edgeStates)) {
    case "one-loop":
      return { verdict: "allowed" };
    case "many-loops":
      return { verdict: "disallowed", violation: "many-loops" };
    case "none":
    case "open":
      return { verdict: "incomplete" };
  }
}

const judges = {
  clue: judgeClues,
  path: judgePath,
  loop: judgeLoop,
} as const satisfies Record<
  LoopPuzzleExampleRule,
  (figure: LoopPuzzleFigureState) => LoopPuzzleExampleJudgement
>;

export function judgeLoopPuzzleExample(
  figure: LoopPuzzleFigureState,
  rule: LoopPuzzleExampleRule,
): LoopPuzzleExampleJudgement {
  return judges[rule](figure);
}

/** 数字のまわりの線の数。数字は例に1つだけ置く。 */
export function countLoopPuzzleExampleClueLines({
  board,
  edgeStates,
}: LoopPuzzleFigureState): number {
  const cell = board.clues.findIndex((clue) => clue !== null);
  return countLoopPuzzleCellLines(board, edgeStates, cell);
}

/** 盤面が待ってから出す印（枝分かれの赤、合った数字の薄さ、多い数字の赤）が、新しく出るか。 */
export function hasLoopPuzzleDelayedMarkAppeared(
  before: LoopPuzzleFigureState,
  after: LoopPuzzleFigureState,
): boolean {
  const shown = inspectLoopPuzzleBoard(before.board, before.edgeStates);
  const next = inspectLoopPuzzleBoard(after.board, after.edgeStates);
  return (
    next.branchingDots.some((dot) => !shown.branchingDots.includes(dot)) ||
    next.clueStates.some(
      (state, cell) =>
        state !== null && state !== "open" && state !== shown.clueStates[cell],
    )
  );
}

/**
 * なぞる例で、次に指を置くか、なぞって進む点。`dots` は見せる手の点の順。
 * 見せる手から外れているか、手を終えていれば `null`。
 */
export function findLoopPuzzleTraceHintDot(
  { problem: { board }, puzzleState, activeStroke }: LoopPuzzleSession,
  dots: readonly number[],
): number | null {
  const edges = dots.slice(1).map(function findEdge(dot, order) {
    return findLoopPuzzleEdgeBetween(board, dots[order] ?? dot, dot);
  });
  const drawnCount = puzzleState.filter((state) => state !== null).length;
  const following = edges
    .slice(0, drawnCount)
    .every((edge) => edge !== null && puzzleState[edge] === "line");
  if (!following || drawnCount >= edges.length) {
    return null;
  }
  if (activeStroke === null) {
    return dots[drawnCount] ?? null;
  }
  return activeStroke.stroke.dots.at(-1) === dots[drawnCount]
    ? (dots[drawnCount + 1] ?? null)
    : null;
}

/**
 * 見せる手の終わりまでなぞった指を、離さずに `returnDot` まで戻すときの、次に進む点。
 * 指を離したか、見せる道から外れたか、戻り終えていれば `null`。
 */
export function findLoopPuzzleTraceReturnHintDot(
  { activeStroke }: LoopPuzzleSession,
  dots: readonly number[],
  returnDot: number,
): number | null {
  const traced = activeStroke?.stroke.dots ?? [];
  const onRoute = traced.every((dot, order) => dot === dots[order]);
  return onRoute && traced.length - 1 > dots.indexOf(returnDot)
    ? (traced.at(-2) ?? null)
    : null;
}

/** なぞり始めるときに指を置く点。見せる手の始めの点と、線のある点。 */
export function listLoopPuzzleTraceStartDots(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  startDot: number,
): number[] {
  return Array.from(
    { length: countLoopPuzzleDots(grid) },
    (_, dot) => dot,
  ).filter(
    (dot) =>
      dot === startDot ||
      listLoopPuzzleDotEdges(grid, dot).some(
        (edge) => edgeStates[edge] === "line",
      ),
  );
}
