import {
  DIRECTION_COUNT,
  isSettled,
  listOpeningsInSet,
  type OpeningMask,
  type OrientationSet,
  oppositeDirections,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import { NO_NEIGHBOR } from "@/games/pipe-puzzle/problem/generation/reading-grid";
import {
  type PipePuzzleReadingProgress,
  type PipePuzzleReadingState,
  recordSettledPipes,
} from "@/games/pipe-puzzle/problem/generation/reading-state";
import { getPipePuzzleCellPosition } from "@/games/pipe-puzzle/puzzle/board";

/** 人が数えると見込む、いちばん広い所のマスの数。 */
const LARGEST_COUNTED_CELL_COUNT = 6;

type CountedBorder = { cell: number; direction: number; isOpen: boolean };

/**
 * 狭い所の口の数を数えて、開くか閉じるかが分かる境目。
 *
 * マスを市松の2色に分けると、向き合った口は必ず2色の1つずつになる。そのため、狭い所に残った口の数を色ごとに数えた差は、
 * その所から外へ出る口の、色ごとの数の差に等しい。差がこれ以上大きく（小さく）なれない値のときは、外との境目の開閉が全部決まる。
 *
 * 「開くなら白から黒へ、閉じるなら黒から白へ」と境目に矢印を付けると、全部が決まる所は、矢印が外へ出ていかないマスの集まりになる。
 * 矢印は答えから付けるが、残りの口の数に合うどの組み合わせから付けても同じ境目が決まるので、答えを知らない人の読みと変わらない。
 */
function listCountedBorders(
  state: PipePuzzleReadingState,
  answer: readonly OpeningMask[],
): CountedBorder[] {
  const { openedMasks, closedMasks, grid } = state;
  const { neighbors, cells } = grid;

  function pointsOutward(cell: number, direction: number): boolean {
    const { row, column } = getPipePuzzleCellPosition(grid, cell);
    const isBlack = (row + column) % 2 === 0;
    const isOpen = ((answer[cell]! >> direction) & 1) === 1;
    return isBlack !== isOpen;
  }

  /** `start` から矢印を（`followsArrows` が `false` なら逆向きに）たどって着くマスが、`avoided` を含まず狭い所に収まるか。 */
  function staysInside(
    start: number,
    avoided: number,
    followsArrows: boolean,
  ): boolean {
    const region = [start];
    for (const cell of region) {
      const unknown = ~(openedMasks[cell]! | closedMasks[cell]!);
      for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
        if (
          ((unknown >> direction) & 1) === 0 ||
          pointsOutward(cell, direction) !== followsArrows
        ) {
          continue;
        }
        const neighbor = neighbors[cell * DIRECTION_COUNT + direction]!;
        if (neighbor === avoided) {
          return false;
        }
        if (!region.includes(neighbor)) {
          if (region.length === LARGEST_COUNTED_CELL_COUNT) {
            return false;
          }
          region.push(neighbor);
        }
      }
    }
    return true;
  }

  return cells.flatMap((cell) => {
    const unknown = ~(openedMasks[cell]! | closedMasks[cell]!);
    const borders: CountedBorder[] = [];
    for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
      const neighbor = neighbors[cell * DIRECTION_COUNT + direction]!;
      // 1つの境目は、矢印の出る側のマスからだけ調べる。
      if (
        neighbor === NO_NEIGHBOR ||
        ((unknown >> direction) & 1) === 0 ||
        !pointsOutward(cell, direction)
      ) {
        continue;
      }
      if (
        staysInside(neighbor, cell, true) ||
        staysInside(cell, neighbor, false)
      ) {
        borders.push({
          cell,
          direction,
          isOpen: ((answer[cell]! >> direction) & 1) === 1,
        });
      }
    }
    return borders;
  });
}

function keepOrientations(
  orientations: OrientationSet,
  direction: number,
  isOpen: boolean,
): OrientationSet {
  return listOpeningsInSet(orientations)
    .filter((openings) => (((openings >> direction) & 1) === 1) === isOpen)
    .reduce((kept, openings) => kept | (1 << openings), 0);
}

/** 狭い所の口の数を数えて分かった境目に合わない向きを外し、外したマスを返す。 */
export function readByCounting(
  state: PipePuzzleReadingState,
  progress: PipePuzzleReadingProgress,
  answer: readonly OpeningMask[],
): number[] {
  const { orientations, grid } = state;
  const narrowedCells = new Set<number>();
  let settledCount = 0;
  for (const { cell, direction, isOpen } of listCountedBorders(state, answer)) {
    const neighbor = grid.neighbors[cell * DIRECTION_COUNT + direction]!;
    for (const [side, facing] of [
      [cell, direction],
      [neighbor, oppositeDirections[direction]!],
    ] as const) {
      const current = orientations[side]!;
      const kept = keepOrientations(current, facing, isOpen);
      if (kept !== current) {
        orientations[side] = kept;
        narrowedCells.add(side);
        settledCount += isSettled(kept) ? 1 : 0;
      }
    }
  }
  recordSettledPipes(progress, settledCount);
  return [...narrowedCells];
}
