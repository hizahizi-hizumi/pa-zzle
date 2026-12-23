import {
  LINE_CONNECT_ENDGAME_OPEN_CELL_COUNT,
  lineConnectBasicReading,
  traceLineConnectHumanSolve,
  tryDecision,
} from "@/games/line-connect/problem/generation/human-solver";
import {
  createLineLayout,
  type LineConnectLayout,
  reconnectLineEnd,
  toLayoutPairs,
} from "@/games/line-connect/problem/generation/line-layout";
import type { LineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import {
  LINE_CONNECT_NO_CONFLICT,
  type LineConnectReadingOptions,
  LineConnectReadingState,
} from "@/games/line-connect/problem/generation/reading-state";
import type { ProblemRandom } from "@/games/problem-seed";

const MAXIMUM_RECONNECTION_COUNT = 2500;

/** 読めないマスの増えるつなぎ替えを受け入れる割合は、増えたマスの数をこの値で割って決める。 */
const WORSENING_CELL_TOLERANCE = 2.4;

const EASIER_LAYOUT_ACCEPTANCE = 0.05;

/** 深さ `readingDepth` までの読みで、通り道が決まらないマスの数。 */
function countUnreadableCells(
  state: LineConnectReadingState,
  layout: LineConnectLayout,
  readingDepth: number,
): number {
  const { grid, edgeStates, undecidedCounts } = state;
  const options = {
    ...lineConnectBasicReading,
    roundLimit: readingDepth,
    cutOffCheck: "every-round",
  } as const satisfies LineConnectReadingOptions;
  state.load(toLayoutPairs(layout));
  if (state.advance(lineConnectBasicReading) !== LINE_CONNECT_NO_CONFLICT) {
    return grid.cellCount;
  }
  let lastDecidedEdge = 0;
  let edge = 0;
  while (state.undecidedEdgeCount > 0) {
    if (edgeStates[edge]! < 0) {
      for (const passes of [true, false]) {
        if (
          tryDecision(state, edge, passes, options) === LINE_CONNECT_NO_CONFLICT
        ) {
          continue;
        }
        state.clearTouched();
        if (
          !state.decide(edge, !passes) ||
          state.advance(lineConnectBasicReading) !== LINE_CONNECT_NO_CONFLICT
        ) {
          return grid.cellCount;
        }
        lastDecidedEdge = edge;
        break;
      }
    }
    edge = (edge + 1) % grid.edgeCount;
    if (edge === lastDecidedEdge) {
      break;
    }
  }
  return undecidedCounts.reduce(
    (count, undecidedCount) => count + (undecidedCount > 0 ? 1 : 0),
    0,
  );
}

/** 手詰まりが深く多いほど大きい。手直しの向きを決めるためだけの量で、難易度の分類には使わない。 */
function measureStallWeight(
  grid: LineConnectReadingGrid,
  layout: LineConnectLayout,
  readingDepth: number,
): number {
  const trace = traceLineConnectHumanSolve(grid, toLayoutPairs(layout), {
    maximumDepth: readingDepth,
  });
  if (trace.status === "contradiction") {
    return 0;
  }
  const weights = {
    "dead-end": 1,
    "cut-off": 1,
    crossing: 2,
    bottleneck: 2,
    chain: 2,
  } as const;
  return trace.stalls
    .filter(
      ({ openCellCount }) =>
        openCellCount > LINE_CONNECT_ENDGAME_OPEN_CELL_COUNT,
    )
    .reduce((sum, { kind, depth }) => sum + weights[kind] + 2 * depth, 0);
}

/**
 * 深さ `readingDepth` までの読みで全部のマスが決まる線の並びを、端のつなぎ替えで探す。読み切れる並びは答えが1通りになる。
 * 見つからなければ null。
 */
export function findReadableLayout(
  grid: LineConnectReadingGrid,
  lineCount: number,
  readingDepth: number,
  random: ProblemRandom,
): LineConnectLayout | null {
  const state = new LineConnectReadingState(grid);
  let layout = createLineLayout(grid, lineCount, random);
  let unreadableCount = countUnreadableCells(state, layout, readingDepth);
  let reconnectionCount = 0;
  while (
    unreadableCount > 0 &&
    reconnectionCount < MAXIMUM_RECONNECTION_COUNT
  ) {
    const candidate = reconnectLineEnd(grid, layout, random);
    if (candidate === null) {
      continue;
    }
    reconnectionCount += 1;
    const candidateCount = countUnreadableCells(state, candidate, readingDepth);
    if (
      candidateCount <= unreadableCount ||
      random() <
        Math.exp((unreadableCount - candidateCount) / WORSENING_CELL_TOLERANCE)
    ) {
      layout = candidate;
      unreadableCount = candidateCount;
    }
  }
  return unreadableCount === 0 ? layout : null;
}

/** 読み切れることを保ったまま、手詰まりが深く多くなる向きへ `stepCount` 回つなぎ替える。 */
export function deepenLayout(
  grid: LineConnectReadingGrid,
  initialLayout: LineConnectLayout,
  readingDepth: number,
  stepCount: number,
  random: ProblemRandom,
): LineConnectLayout {
  const state = new LineConnectReadingState(grid);
  let layout = initialLayout;
  let weight = measureStallWeight(grid, layout, readingDepth);
  let step = 0;
  while (step < stepCount) {
    const candidate = reconnectLineEnd(grid, layout, random);
    if (candidate === null) {
      continue;
    }
    step += 1;
    if (countUnreadableCells(state, candidate, readingDepth) > 0) {
      continue;
    }
    const candidateWeight = measureStallWeight(grid, candidate, readingDepth);
    if (candidateWeight >= weight || random() < EASIER_LAYOUT_ACCEPTANCE) {
      layout = candidate;
      weight = candidateWeight;
    }
  }
  return layout;
}
