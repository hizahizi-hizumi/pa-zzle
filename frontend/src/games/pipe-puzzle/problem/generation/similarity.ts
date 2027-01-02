import {
  type BoardOrientation,
  boardOrientations,
  mapPipePuzzleCells,
  orientPipePuzzleBoard,
} from "@/games/pipe-puzzle/problem/generation/board-orientation";
import {
  DIRECTION_COUNT,
  isSettled,
  type OpeningMask,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import { getPipePuzzleReadingGrid } from "@/games/pipe-puzzle/problem/generation/reading-grid";
import {
  createPipePuzzleReadingState,
  type PipePuzzleReadingState,
  readEdgesAndNeighbors,
  readWithoutTrial,
} from "@/games/pipe-puzzle/problem/generation/reading-state";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import { getPipePuzzleCellPosition } from "@/games/pipe-puzzle/puzzle/board";
import { type PipeKind, pipeDirections } from "@/games/pipe-puzzle/puzzle/pipe";

/** 要る読みの深さ。端と隣だけで解ける・輪や閉じたまとまりも見る・仮に向ける。 */
type ReadingKind = "neighbor" | "shape" | "trial";

/** 考えどころのパイプの場所。同じ種類ごとに、`列 + 行 * CORE_ROW_STRIDE` で表す。 */
type CorePlaces = ReadonlyMap<PipeKind, readonly number[]>;

/**
 * 近さを比べるための、1問の姿。並びは、回転・反転の順。
 * 考えどころは、その問題に要る読みより1つ浅い読みを使い切っても、向きの決まらないパイプの集まり。
 */
export type PipePuzzleSimilarityForms = {
  board: PipePuzzleBoard;
  readingKind: ReadingKind;
  corePipeCount: number;
  kindsByOrientation: readonly (readonly PipeKind[])[];
  /** つなぎ目の両側のマスの番号から作る番号。 */
  joints: readonly number[];
  jointSetsByOrientation: readonly ReadonlySet<number>[];
  corePlacesByOrientation: readonly CorePlaces[];
};

// 置き場所の差が、列の差と行の差の組ごとに違う数になる幅。
const CORE_ROW_STRIDE = 64;

const rightDirection = pipeDirections.indexOf("right");
const downDirection = pipeDirections.indexOf("down");

function listUnsettledCells({
  grid,
  orientations,
}: PipePuzzleReadingState): number[] {
  return grid.cells.filter((cell) => !isSettled(orientations[cell]!));
}

function findCore(board: PipePuzzleBoard): {
  readingKind: ReadingKind;
  cells: readonly number[];
} {
  const state = createPipePuzzleReadingState(board);
  const progress = { stepCount: 0, settledCount: 0 };
  readEdgesAndNeighbors(state, progress);
  const beyondNeighbors = listUnsettledCells(state);
  readWithoutTrial(state, progress);
  const beyondShapes = listUnsettledCells(state);
  if (beyondShapes.length > 0) {
    return { readingKind: "trial", cells: beyondShapes };
  }
  return {
    readingKind: beyondNeighbors.length > 0 ? "shape" : "neighbor",
    cells: beyondNeighbors,
  };
}

function groupCorePlaces(
  board: PipePuzzleBoard,
  cells: readonly number[],
  { swapsAxes, flipsColumns, flipsRows }: BoardOrientation,
): CorePlaces {
  const places = new Map<PipeKind, number[]>();
  for (const cell of cells) {
    const { row, column } = getPipePuzzleCellPosition(board, cell);
    const place =
      (swapsAxes ? row : column) * (flipsColumns ? -1 : 1) +
      (swapsAxes ? column : row) * (flipsRows ? -1 : 1) * CORE_ROW_STRIDE;
    const kind = board.pipes[cell]!;
    const sameKind = places.get(kind);
    if (sameKind) {
      sameKind.push(place);
    } else {
      places.set(kind, [place]);
    }
  }
  return places;
}

export function createPipePuzzleSimilarityForms(
  board: PipePuzzleBoard,
  answer: readonly OpeningMask[],
): PipePuzzleSimilarityForms {
  const { neighbors, cellCount, cells } = getPipePuzzleReadingGrid(board);
  const { readingKind, cells: coreCells } = findCore(board);
  const jointCells = cells.flatMap((cell) =>
    [rightDirection, downDirection].flatMap((direction) =>
      ((answer[cell]! >> direction) & 1) === 1
        ? [[cell, neighbors[cell * DIRECTION_COUNT + direction]!] as const]
        : [],
    ),
  );
  const sameSizeOrientations = boardOrientations.filter(
    ({ swapsAxes }) => !swapsAxes || board.columns === board.rows,
  );
  const cellMaps = sameSizeOrientations.map(
    (orientation) => mapPipePuzzleCells(board, orientation).targetCells,
  );
  const jointSetsByOrientation = cellMaps.map(
    (cellMap) =>
      new Set(
        jointCells.map(([left, right]) => {
          const mapped = [cellMap[left]!, cellMap[right]!] as const;
          return Math.min(...mapped) * cellCount + Math.max(...mapped);
        }),
      ),
  );
  return {
    board,
    readingKind,
    corePipeCount: coreCells.length,
    kindsByOrientation: sameSizeOrientations.map(
      (orientation) => orientPipePuzzleBoard(board, orientation).pipes,
    ),
    joints: [...jointSetsByOrientation[0]!],
    jointSetsByOrientation,
    corePlacesByOrientation: boardOrientations.map((orientation) =>
      groupCorePlaces(board, coreCells, orientation),
    ),
  };
}

/**
 * 2問の違い。どれも、いちばん近くなる向きで数える。
 * - `cellCount`・`jointCount`: 種類が違うマスと、違うつなぎ目の数。大きさの違う盤では `null`。
 * - `corePipeCount`: 考えどころで違うパイプの数。盤の中での位置のずれもそろえる。
 */
export type PipePuzzleDistance = {
  whole: { cellCount: number; jointCount: number } | null;
  corePipeCount: number;
};

function measureWholeDistance(
  left: PipePuzzleSimilarityForms,
  right: PipePuzzleSimilarityForms,
): PipePuzzleDistance["whole"] {
  if (
    left.board.columns !== right.board.columns ||
    left.board.rows !== right.board.rows
  ) {
    return null;
  }
  let cellCount = Number.POSITIVE_INFINITY;
  for (const kinds of right.kindsByOrientation) {
    let different = 0;
    for (let cell = 0; cell < kinds.length; cell += 1) {
      if (left.board.pipes[cell] !== kinds[cell]) {
        different += 1;
      }
    }
    cellCount = Math.min(cellCount, different);
  }
  let jointCount = Number.POSITIVE_INFINITY;
  for (const joints of right.jointSetsByOrientation) {
    let different = 0;
    for (const joint of left.joints) {
      if (!joints.has(joint)) {
        different += 1;
      }
    }
    jointCount = Math.min(jointCount, different);
  }
  return { cellCount, jointCount };
}

// 位置の差は、列も行も CORE_ROW_STRIDE の半分より小さい。
const shiftOffset = (CORE_ROW_STRIDE * CORE_ROW_STRIDE) / 2;
const overlapCounts = new Uint8Array(CORE_ROW_STRIDE * CORE_ROW_STRIDE);

function measureCoreDistance(
  left: PipePuzzleSimilarityForms,
  right: PipePuzzleSimilarityForms,
): number {
  const leftPlaces = left.corePlacesByOrientation[0]!;
  let largestOverlap = 0;
  for (const rightPlaces of right.corePlacesByOrientation) {
    overlapCounts.fill(0);
    for (const [kind, places] of leftPlaces) {
      const sameKind = rightPlaces.get(kind) ?? [];
      for (const place of places) {
        for (const other of sameKind) {
          const shift = place - other + shiftOffset;
          const count = overlapCounts[shift]! + 1;
          overlapCounts[shift] = count;
          if (count > largestOverlap) {
            largestOverlap = count;
          }
        }
      }
    }
  }
  return Math.max(left.corePipeCount, right.corePipeCount) - largestOverlap;
}

export function measurePipePuzzleDistance(
  left: PipePuzzleSimilarityForms,
  right: PipePuzzleSimilarityForms,
): PipePuzzleDistance {
  return {
    whole: measureWholeDistance(left, right),
    corePipeCount: measureCoreDistance(left, right),
  };
}

const SIMILAR_CELL_RATIO = 0.2;
const SIMILAR_JOINT_RATIO = 0.1;
const SIMILAR_CORE_RATIO = 0.25;

/**
 * 続けて遊ぶと同じ問題に感じるほど似ているか。
 * 盤全体の違いだけでは、まわりだけが違って考える所が同じ問題を見逃すので、考えどころの違いも見る。
 */
export function isSimilarPipePuzzle(
  left: PipePuzzleSimilarityForms,
  right: PipePuzzleSimilarityForms,
): boolean {
  const whole = measureWholeDistance(left, right);
  const cellCount = left.board.pipes.length;
  if (
    whole !== null &&
    (whole.cellCount <= SIMILAR_CELL_RATIO * cellCount ||
      whole.jointCount <= SIMILAR_JOINT_RATIO * (cellCount - 1))
  ) {
    return true;
  }
  return (
    left.readingKind !== "neighbor" &&
    left.readingKind === right.readingKind &&
    measureCoreDistance(left, right) <=
      SIMILAR_CORE_RATIO * Math.max(left.corePipeCount, right.corePipeCount)
  );
}
