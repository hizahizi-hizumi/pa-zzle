import { tryDecision } from "@/games/line-connect/problem/generation/human-solver";
import {
  CELL_EDGE_SLOTS,
  type LineConnectReadingGrid,
  listReadingGridNeighbors,
} from "@/games/line-connect/problem/generation/reading-grid";
import {
  LINE_CONNECT_NO_CONFLICT,
  type LineConnectReadingOptions,
  LineConnectReadingState,
} from "@/games/line-connect/problem/generation/reading-state";
import type { LineConnectPair } from "@/games/line-connect/puzzle/board";
import {
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** `drawnLineRatio` は、引いた線の本数を盤面の線の本数で割った値。1 なら引き直しが無い。 */
export type LineConnectDrawingResult = {
  solved: boolean;
  drawnLineRatio: number;
};

export type LineConnectGuessingResult = {
  solved: boolean;
  undoCount: number;
};

const DRAWING_LIMIT_PER_LINE = 30;

const UNDO_LIMIT = 200;

const STEP_BASE_COST = 0.3;

const CROSSING_COST = 2.5;

const OTHER_LINE_CHANCE = 0.3;

const basicReading = {
  roundLimit: Number.POSITIVE_INFINITY,
  cutOffCheck: "at-end",
  checksCrossing: false,
  checksBottleneck: false,
  checksInterchangeable: false,
} as const satisfies LineConnectReadingOptions;

const visibleReading = {
  ...basicReading,
  roundLimit: 0,
  cutOffCheck: "every-round",
} as const satisfies LineConnectReadingOptions;

/**
 * 先を読まずに線をなぞる人。つないでいない線を引き、ほかの線を横切ったら切って引き直し、全部つないだら余ったマスへ
 * 線をふくらませる。本番と同じく、ほかの丸は通れない。
 */
export function playLineConnectByDrawing(
  grid: LineConnectReadingGrid,
  pairs: readonly LineConnectPair[],
  random: ProblemRandom,
): LineConnectDrawingResult {
  const lineCount = pairs.length;
  const terminals = new Set(pairs.flat());
  const owners = new Int8Array(grid.cellCount).fill(-1);
  for (const [line, pair] of pairs.entries()) {
    for (const cell of pair) {
      owners[cell] = line;
    }
  }
  const drawn = new Map<number, number[]>();

  function erase(line: number): void {
    for (const cell of drawn.get(line) ?? []) {
      if (!terminals.has(cell)) {
        owners[cell] = -1;
      }
    }
    drawn.delete(line);
  }

  function findCheapestPath(
    line: number,
    from: number,
    to: number,
    blocked: ReadonlySet<number>,
  ): number[] | null {
    const costs = new Map([[from, 0]]);
    const previousCells = new Map<number, number>();
    const settled = new Set<number>();
    while (true) {
      let cell: number | null = null;
      for (const [candidate, cost] of costs) {
        if (
          !settled.has(candidate) &&
          (cell === null || cost < costs.get(cell)!)
        ) {
          cell = candidate;
        }
      }
      if (cell === null) {
        return null;
      }
      if (cell === to) {
        const path = [cell];
        for (
          let previous = previousCells.get(cell);
          previous !== undefined;
          previous = previousCells.get(previous)
        ) {
          path.push(previous);
        }
        return path.reverse();
      }
      settled.add(cell);
      for (const neighbor of listReadingGridNeighbors(grid, cell)) {
        if (
          blocked.has(neighbor) ||
          (terminals.has(neighbor) && neighbor !== to)
        ) {
          continue;
        }
        const owner = owners[neighbor]!;
        const cost =
          costs.get(cell)! +
          STEP_BASE_COST -
          Math.log(1 - random()) +
          (owner === -1 || owner === line ? 0 : CROSSING_COST);
        if (cost < (costs.get(neighbor) ?? Number.POSITIVE_INFINITY)) {
          costs.set(neighbor, cost);
          previousCells.set(neighbor, cell);
        }
      }
    }
  }

  function findPath(line: number, via: number | null): number[] | null {
    const [from, to] = pairs[line]!;
    if (via === null || terminals.has(via)) {
      return findCheapestPath(line, from, to, new Set());
    }
    const toVia = findCheapestPath(line, from, via, new Set([to]));
    if (toVia === null) {
      return null;
    }
    const fromVia = findCheapestPath(
      line,
      via,
      to,
      new Set(toVia.slice(0, -1)),
    );
    return fromVia === null ? null : [...toVia, ...fromVia.slice(1)];
  }

  /** 線の1辺を、隣の空き2マスへ回す。回せる所が無ければ false。 */
  function widenLine(line: number): boolean {
    const path = drawn.get(line)!;
    const steps = shuffleProblemValues(
      Array.from({ length: path.length - 1 }, (_, index) => index),
      random,
    );
    for (const step of steps) {
      const from = path[step]!;
      const to = path[step + 1]!;
      const detours = listReadingGridNeighbors(grid, from).flatMap((first) =>
        listReadingGridNeighbors(grid, to).flatMap((second) =>
          owners[first] === -1 &&
          owners[second] === -1 &&
          listReadingGridNeighbors(grid, first).includes(second)
            ? [[first, second] as const]
            : [],
        ),
      );
      if (detours.length > 0) {
        const detour = pickProblemValue(detours, random);
        path.splice(step + 1, 0, ...detour);
        for (const cell of detour) {
          owners[cell] = line;
        }
        return true;
      }
    }
    return false;
  }

  function widenAll(): void {
    let hasWidened = true;
    while (hasWidened) {
      hasWidened = shuffleProblemValues([...drawn.keys()], random)
        .map(widenLine)
        .includes(true);
    }
  }

  const drawingLimit = DRAWING_LIMIT_PER_LINE * lineCount;
  let drawingCount = 0;
  const allLines = pairs.map((_, line) => line);
  while (drawingCount < drawingLimit) {
    const unconnected = allLines.filter((line) => !drawn.has(line));
    let line: number;
    let via: number | null = null;
    if (unconnected.length > 0) {
      line = pickProblemValue(unconnected, random);
    } else {
      widenAll();
      const emptyCells = Array.from(owners.keys()).filter(
        (cell) => owners[cell] === -1,
      );
      if (emptyCells.length === 0) {
        return { solved: true, drawnLineRatio: drawingCount / lineCount };
      }
      via = pickProblemValue(emptyCells, random);
      const nearbyLines = listReadingGridNeighbors(grid, via)
        .map((cell) => owners[cell]!)
        .filter((owner) => owner !== -1);
      line = pickProblemValue(
        nearbyLines.length > 0 && random() >= OTHER_LINE_CHANCE
          ? nearbyLines
          : allLines,
        random,
      );
    }
    const previousPath = drawn.get(line);
    erase(line);
    const path = findPath(line, via);
    drawingCount += 1;
    if (path === null) {
      if (previousPath) {
        drawn.set(line, previousPath);
        for (const cell of previousPath) {
          owners[cell] = line;
        }
      }
      continue;
    }
    for (const cell of path) {
      const owner = owners[cell]!;
      if (owner !== -1 && owner !== line) {
        erase(owner);
      }
      owners[cell] = line;
    }
    drawn.set(line, path);
  }
  return { solved: false, drawnLineRatio: drawingCount / lineCount };
}

/**
 * 通り道の数で決まる所は引き、止まったら線の先を当てずっぽうに1マス延ばす人。行き詰まりが見えたら戻す。
 * `readsAhead` なら、1手先に見える行き止まりと切り離しも読む。
 */
export function playLineConnectByGuessing(
  grid: LineConnectReadingGrid,
  pairs: readonly LineConnectPair[],
  random: ProblemRandom,
  readsAhead: boolean,
): LineConnectGuessingResult {
  const state = new LineConnectReadingState(grid);
  state.load(pairs);
  let undoCount = 0;

  function decideAndRead(edge: number, passes: boolean): boolean {
    state.clearTouched();
    return (
      state.decide(edge, passes) &&
      state.advance(basicReading) === LINE_CONNECT_NO_CONFLICT
    );
  }

  /** 1手先に見える行き詰まりで決まる所を、無くなるまで引く。もう解けないと分かれば false。 */
  function settle(): boolean {
    let hasDecided = readsAhead;
    while (hasDecided) {
      hasDecided = false;
      for (let edge = 0; edge < grid.edgeCount; edge += 1) {
        for (const passes of [true, false]) {
          if (
            state.edgeStates[edge]! >= 0 ||
            tryDecision(state, edge, passes, visibleReading) ===
              LINE_CONNECT_NO_CONFLICT
          ) {
            continue;
          }
          if (!decideAndRead(edge, !passes)) {
            return false;
          }
          hasDecided = true;
        }
      }
    }
    return true;
  }

  function complete(): "solved" | "blocked" | "undo-limit" {
    if (state.undecidedEdgeCount === 0) {
      return "solved";
    }
    const tips = Array.from(
      { length: grid.cellCount },
      (_, cell) => cell,
    ).filter(
      (cell) => state.neededCounts[cell] !== 0 && state.lineNumbers[cell] !== 0,
    );
    const tip = pickProblemValue(tips, random);
    const options = shuffleProblemValues(
      Array.from(
        grid.cellEdges.subarray(
          tip * CELL_EDGE_SLOTS,
          (tip + 1) * CELL_EDGE_SLOTS,
        ),
      ).filter((edge) => edge >= 0 && state.edgeStates[edge]! < 0),
      random,
    );
    for (const edge of options) {
      const { mark } = state;
      if (decideAndRead(edge, true) && settle()) {
        const result = complete();
        if (result !== "blocked") {
          return result;
        }
      }
      if (undoCount >= UNDO_LIMIT) {
        return "undo-limit";
      }
      state.rewind(mark);
      undoCount += 1;
    }
    return "blocked";
  }

  const isReadable =
    state.advance(basicReading) === LINE_CONNECT_NO_CONFLICT && settle();
  return { solved: isReadable && complete() === "solved", undoCount };
}
