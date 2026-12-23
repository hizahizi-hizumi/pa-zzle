import {
  addEdge,
  countEdges,
  createEdgeSet,
  type EdgeSet,
  hasEdge,
  listEdges,
} from "@/games/pearl-loop/problem/generation/edge-set";
import {
  type KnownReadings,
  readThrough,
} from "@/games/pearl-loop/problem/generation/human-solver";
import {
  createReadingBoard,
  getReadingGeometry,
} from "@/games/pearl-loop/problem/generation/reading-board";
import { createReadingState } from "@/games/pearl-loop/problem/generation/reading-state";
import { roundHalfToEven } from "@/games/pearl-loop/problem/generation/rounding";
import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopGrid } from "@/games/pearl-loop/puzzle/grid";

/**
 * 問題の生成に使う乱数。`pickIndex` は 0 以上 `count` 未満の整数。
 * 整数の作り方を分けるのは、調査コードと同じ乱数列を渡して、同じ問題ができることを確かめるため。
 */
export type GenerationRandom = {
  next: () => number;
  pickIndex: (count: number) => number;
};

function pick<T>(random: GenerationRandom, values: readonly T[]): T {
  return values[random.pickIndex(values.length)]!;
}

/** 輪の内側の面。面の番号の順に、内側なら 1。面は4つのマスの中心で囲まれた四角。 */
export type LoopInterior = Uint8Array;

const surroundingOffsets = [
  [-1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
] as const;

/** 面の内外を入れ替えても、輪が1つのままで、同じマスを2度通らないか。 */
function canFlipFace(
  interior: LoopInterior,
  faceColumns: number,
  faceRows: number,
  face: number,
): boolean {
  const row = Math.floor(face / faceColumns);
  const column = face % faceColumns;
  const around = surroundingOffsets.map(([rowStep, columnStep]) => {
    const nextRow = row + rowStep;
    const nextColumn = column + columnStep;
    return (
      nextRow >= 0 &&
      nextRow < faceRows &&
      nextColumn >= 0 &&
      nextColumn < faceColumns &&
      interior[nextRow * faceColumns + nextColumn] === 1
    );
  });
  const changeCount = around.filter(
    (inside, index) => inside !== around.at(index - 1),
  ).length;
  const sideCount = around.filter(
    (inside, index) => index % 2 === 0 && inside,
  ).length;
  return changeCount === 2 && sideCount > 0 && sideCount < 4;
}

function countInside(interior: LoopInterior): number {
  return interior.reduce((sum, inside) => sum + inside, 0);
}

/** 内側の面を、輪が1つのまま、面の `insideShare` の割合まで無作為に増やす。 */
export function growLoopInterior(
  { columns, rows }: PearlLoopGrid,
  insideShare: number,
  random: GenerationRandom,
): LoopInterior {
  const faceColumns = columns - 1;
  const faceRows = rows - 1;
  const faceCount = faceColumns * faceRows;
  const interior = new Uint8Array(faceCount);
  interior[random.pickIndex(faceCount)] = 1;
  const goal = roundHalfToEven(insideShare * faceCount);
  let insideCount = 1;
  for (
    let attempt = 0;
    attempt < 40 * faceCount && insideCount < goal;
    attempt += 1
  ) {
    const face = random.pickIndex(faceCount);
    if (
      interior[face] === 0 &&
      canFlipFace(interior, faceColumns, faceRows, face)
    ) {
      interior[face] = 1;
      insideCount += 1;
    }
  }
  return interior;
}

/** 内側の面のまわりをひと回りする糸。 */
export function traceLoopAround(
  grid: PearlLoopGrid,
  interior: LoopInterior,
): EdgeSet {
  const { edgeCount, edgeFaces } = getReadingGeometry(grid);
  const loop = createEdgeSet();
  for (let edge = 0; edge < edgeCount; edge += 1) {
    const one = interior[edgeFaces[edge * 2]!] ?? 0;
    const other = interior[edgeFaces[edge * 2 + 1]!] ?? 0;
    if (one !== other) {
      addEdge(loop, edge);
    }
  }
  return loop;
}

/** 輪の上に、決まりに合う真珠を置けるだけ置いた盤面。 */
export function placeEveryPearl(
  grid: PearlLoopGrid,
  loop: EdgeSet,
): PearlLoopBoard {
  const { cellCount, cellEdges, neighborCells } = getReadingGeometry(grid);

  function goesOn(cell: number, direction: number): boolean {
    const edge =
      cellEdges[neighborCells[cell * 4 + direction]! * 4 + direction]!;
    return edge >= 0 && hasEdge(loop, edge);
  }

  function choosePearl(cell: number): PearlLoopPearl | null {
    const [first, second] = [0, 1, 2, 3].filter((direction) => {
      const edge = cellEdges[cell * 4 + direction]!;
      return edge >= 0 && hasEdge(loop, edge);
    });
    if (first === undefined || second === undefined) {
      return null;
    }
    const bothGoOn = goesOn(cell, first) && goesOn(cell, second);
    if (second - first === 2) {
      return bothGoOn ? null : "white";
    }
    return bothGoOn ? "black" : null;
  }

  return {
    columns: grid.columns,
    rows: grid.rows,
    pearls: Array.from({ length: cellCount }, (_, cell) => choosePearl(cell)),
  };
}

/** 真珠を置けるだけ置いて `known` の読みで進めたとき、決まらずに残る境目。輪を閉じて解き終えたときは、最後の境目。 */
function findUnsettledEdges(
  grid: PearlLoopGrid,
  interior: LoopInterior,
  known: KnownReadings,
): EdgeSet {
  const state = createReadingState(
    createReadingBoard(placeEveryPearl(grid, traceLoopAround(grid, interior))),
  );
  if (readThrough(state, known) === "solved") {
    return createEdgeSet(state.closing ? [state.closing.edge] : []);
  }
  const { edgeCount } = state.board.geometry;
  return createEdgeSet(
    Array.from({ length: edgeCount }, (_, edge) => edge).filter(
      (edge) => !hasEdge(state.threads, edge) && !hasEdge(state.crosses, edge),
    ),
  );
}

const flipCounts = [1, 1, 2, 3] as const;

/** 決まらない境目の近くではない面を選ぶ割合。 */
const DISTANT_FLIP_RATIO = 0.3;

export type SettledLoop = { interior: LoopInterior; stepCount: number };

/**
 * 答えが1つに決まらない所の輪を、決まらない境目が増えない向きへ、少しずつ組み替える。
 * `maximumStepCount` 回で全部が決まらなければ `null`。
 */
export function settleLoop(
  grid: PearlLoopGrid,
  start: LoopInterior,
  known: KnownReadings,
  maximumStepCount: number,
  random: GenerationRandom,
): SettledLoop | null {
  const { edgeFaces } = getReadingGeometry(grid);
  const faceColumns = grid.columns - 1;
  const faceRows = grid.rows - 1;
  const faceCount = faceColumns * faceRows;
  let interior = start;
  let unsettled = findUnsettledEdges(grid, interior, known);
  for (let stepCount = 0; stepCount < maximumStepCount; stepCount += 1) {
    const edges = listEdges(unsettled);
    if (edges.length === 0) {
      return { interior, stepCount };
    }
    const changed = interior.slice();
    const flipCount = pick(random, flipCounts);
    for (let flip = 0; flip < flipCount; flip += 1) {
      const edge = pick(random, edges);
      let face = edgeFaces[edge * 2 + random.pickIndex(2)]!;
      if (face === faceCount || random.next() < DISTANT_FLIP_RATIO) {
        face = random.pickIndex(faceCount);
      }
      if (canFlipFace(changed, faceColumns, faceRows, face)) {
        changed[face] = changed[face] === 1 ? 0 : 1;
      }
    }
    const isSame = changed.every((inside, face) => inside === interior[face]);
    if (isSame || countInside(changed) === 0) {
      continue;
    }
    const nextUnsettled = findUnsettledEdges(grid, changed, known);
    if (countEdges(nextUnsettled) <= edges.length) {
      interior = changed;
      unsettled = nextUnsettled;
    }
  }
  return null;
}

/** 輪が、盤のどの端からも1列以内まで来るか。 */
export function reachesEverySide(grid: PearlLoopGrid, loop: EdgeSet): boolean {
  const { edgeCells } = getReadingGeometry(grid);
  const cells = listEdges(loop).flatMap((edge) => [
    ...edgeCells.subarray(edge * 2, edge * 2 + 2),
  ]);
  const rows = cells.map((cell) => Math.floor(cell / grid.columns));
  const columns = cells.map((cell) => cell % grid.columns);
  return (
    Math.min(...rows) <= 1 &&
    Math.min(...columns) <= 1 &&
    Math.max(...rows) >= grid.rows - 2 &&
    Math.max(...columns) >= grid.columns - 2
  );
}
