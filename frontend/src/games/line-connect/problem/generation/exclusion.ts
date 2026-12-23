import type { DifficultyLevel } from "@/games/difficulty";
import {
  CELL_EDGE_SLOTS,
  type LineConnectReadingGrid,
  NO_EDGE,
} from "@/games/line-connect/problem/generation/reading-grid";
import {
  LINE_CONNECT_NO_CONFLICT,
  type LineConnectReadingOptions,
  LineConnectReadingState,
} from "@/games/line-connect/problem/generation/reading-state";
import {
  areLineConnectCellsAdjacent,
  type LineConnectPair,
} from "@/games/line-connect/puzzle/board";

/**
 * 線を1本ずつ別々に見て決まる度合い。1本について丸から丸への道を全部試し、引いた直後に行き止まりも切り離しも見えない道が
 * 1つだけなら「決まる」とする。
 * - `linesFixedAtStart`: 何も引いていない盤面で決まる線の数。
 * - `linesFixedInOrder`: 決まった線を引きながら進めて、最後までに決まる線の数。
 * - `routeLimitHitCount`: 道を試す数の上限に達して打ち切った回数。
 */
export type LineConnectIndependence = {
  linesFixedAtStart: number;
  linesFixedInOrder: number;
  routeLimitHitCount: number;
};

export const lineConnectExclusions = [
  "fixed-at-start",
  "fixed-in-order",
  "short-lines",
  "adjacent-terminals",
  "dominant-line",
] as const;

export type LineConnectExclusion = (typeof lineConnectExclusions)[number];

const ROUTE_STEP_LIMIT = 3000;

const SHORT_LINE_CELL_COUNT = 4;

const visibleReading = {
  roundLimit: 0,
  cutOffCheck: "every-round",
  checksCrossing: false,
  checksBottleneck: false,
  checksInterchangeable: false,
} as const satisfies LineConnectReadingOptions;

type Routes = { drawings: number[][]; hitsLimit: boolean };

/** 引いた直後に行き止まりも切り離しも見えない道を、2つ見つかるまで集める。 */
function findOpenRoutes(
  state: LineConnectReadingState,
  [from, to]: LineConnectPair,
): Routes {
  const { cellEdges, cellNeighbors, edgeCount } = state.grid;
  const drawings: number[][] = [];
  let stepCount = 0;
  function extend(cell: number): boolean {
    const first = cell * CELL_EDGE_SLOTS;
    for (let slot = first; slot < first + CELL_EDGE_SLOTS; slot += 1) {
      const edge = cellEdges[slot]!;
      if (edge === NO_EDGE || state.edgeStates[edge]! >= 0) {
        continue;
      }
      stepCount += 1;
      if (stepCount > ROUTE_STEP_LIMIT) {
        return true;
      }
      const { mark } = state;
      state.clearTouched();
      if (
        state.decide(edge, true) &&
        state.advance(visibleReading) === LINE_CONNECT_NO_CONFLICT
      ) {
        const neighbor = cellNeighbors[slot]!;
        if (neighbor === to) {
          drawings.push(
            Array.from({ length: edgeCount }, (_, index) => index).filter(
              (index) => state.edgeStates[index] === 1,
            ),
          );
        } else if (extend(neighbor)) {
          state.rewind(mark);
          return true;
        }
      }
      state.rewind(mark);
      if (drawings.length > 1) {
        return true;
      }
    }
    return false;
  }
  const stopsEarly = extend(from);
  return { drawings, hitsLimit: stopsEarly && drawings.length < 2 };
}

export function measureLineIndependence(
  grid: LineConnectReadingGrid,
  pairs: readonly LineConnectPair[],
): LineConnectIndependence {
  const state = new LineConnectReadingState(grid);
  state.load(pairs);
  if (state.advance(visibleReading) !== LINE_CONNECT_NO_CONFLICT) {
    throw new Error("The Line Connect problem has no solution");
  }
  let remaining = [...pairs];
  let routeLimitHitCount = 0;
  let linesFixedAtStart: number | null = null;
  while (remaining.length > 0) {
    const fixed: { pair: LineConnectPair; drawing: number[] }[] = [];
    for (const pair of remaining) {
      const [first, second] = pair;
      const { drawings, hitsLimit } = findOpenRoutes(state, [
        Math.min(first, second),
        Math.max(first, second),
      ]);
      routeLimitHitCount += hitsLimit ? 1 : 0;
      const [drawing] = drawings;
      if (drawing !== undefined && drawings.length === 1 && !hitsLimit) {
        fixed.push({ pair, drawing });
      }
    }
    linesFixedAtStart ??= fixed.length;
    if (fixed.length === 0) {
      break;
    }
    for (const { drawing } of fixed) {
      for (const edge of drawing) {
        state.clearTouched();
        if (
          !state.decide(edge, true) ||
          state.advance(visibleReading) !== LINE_CONNECT_NO_CONFLICT
        ) {
          throw new Error("A Line Connect line fixed alone has a conflict");
        }
      }
    }
    remaining = remaining.filter(
      (pair) => !fixed.some((line) => line.pair === pair),
    );
  }
  return {
    linesFixedAtStart: linesFixedAtStart ?? 0,
    linesFixedInOrder: pairs.length - remaining.length,
    routeLimitHitCount,
  };
}

/** 線を1本ずつ別々に引けば済む問題や、線の長さが極端に偏る問題を、問題集から除く理由。当てはまらなければ空。 */
export function listLineConnectExclusions(
  difficulty: DifficultyLevel,
  grid: LineConnectReadingGrid,
  lines: readonly (readonly number[])[],
  { linesFixedAtStart, linesFixedInOrder }: LineConnectIndependence,
): LineConnectExclusion[] {
  const lineCount = lines.length;
  const shortLineCount = lines.filter(
    ({ length }) => length <= SHORT_LINE_CELL_COUNT,
  ).length;
  const adjacentPairCount = lines.filter((line) =>
    areLineConnectCellsAdjacent(grid, line[0]!, line[line.length - 1]!),
  ).length;
  const longestCellCount = Math.max(...lines.map(({ length }) => length));
  const matches = {
    "fixed-at-start": linesFixedAtStart === lineCount,
    "fixed-in-order":
      Number(difficulty) >= 3 && linesFixedInOrder === lineCount,
    "short-lines": shortLineCount * 2 > lineCount,
    "adjacent-terminals": adjacentPairCount * 2 >= lineCount,
    "dominant-line": longestCellCount * 2 > grid.cellCount,
  } as const satisfies Record<LineConnectExclusion, boolean>;
  return lineConnectExclusions.filter((exclusion) => matches[exclusion]);
}
