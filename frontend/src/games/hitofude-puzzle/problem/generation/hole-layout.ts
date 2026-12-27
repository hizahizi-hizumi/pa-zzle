import {
  getHitofudePuzzleCellPosition,
  type HitofudePuzzleBoard,
  listHitofudePuzzleGridNeighbors,
} from "@/games/hitofude-puzzle/puzzle/board";

export type HitofudePuzzleHoleLayout = {
  holeCount: number;
  largestHoleClusterSize: number;
  quadrantsWithHolesCount: number;
  openBlockRatio: number;
};

export const hitofudePuzzleHoleLayoutCriteria = {
  holeRatio: { minimum: 0.08, maximum: 0.25 },
  maximumHoleClusterSize: 3,
  quadrantRuleMinimumHoleCount: 4,
  minimumQuadrantsWithHoles: 3,
  minimumOpenBlockRatio: 0.35,
} as const;

const OPEN_BLOCK_SHORTAGE_SCALE = 20;

function measureLargestHoleClusterSize(board: HitofudePuzzleBoard): number {
  const holes = new Set(board.holes);
  const reached = new Set<number>();
  let largest = 0;
  for (const hole of board.holes) {
    if (reached.has(hole)) {
      continue;
    }
    reached.add(hole);
    const pending = [hole];
    let clusterSize = 0;
    for (let cell = pending.pop(); cell !== undefined; cell = pending.pop()) {
      clusterSize += 1;
      for (const neighbor of listHitofudePuzzleGridNeighbors(
        board.size,
        cell,
      )) {
        if (holes.has(neighbor) && !reached.has(neighbor)) {
          reached.add(neighbor);
          pending.push(neighbor);
        }
      }
    }
    largest = Math.max(largest, clusterSize);
  }
  return largest;
}

function listHalves(size: number, position: number): number[] {
  const middle = size / 2 - 0.5;
  return position < middle ? [0] : position > middle ? [1] : [0, 1];
}

function countQuadrantsWithHoles(board: HitofudePuzzleBoard): number {
  const quadrants = new Set<number>();
  for (const hole of board.holes) {
    const { row, column } = getHitofudePuzzleCellPosition(board.size, hole);
    for (const rowHalf of listHalves(board.size, row)) {
      for (const columnHalf of listHalves(board.size, column)) {
        quadrants.add(rowHalf * 2 + columnHalf);
      }
    }
  }
  return quadrants.size;
}

function measureOpenBlockRatio(board: HitofudePuzzleBoard): number {
  const { size } = board;
  const holes = new Set(board.holes);
  let openBlockCount = 0;
  for (let row = 0; row + 1 < size; row += 1) {
    for (let column = 0; column + 1 < size; column += 1) {
      const topLeft = row * size + column;
      const block = [topLeft, topLeft + 1, topLeft + size, topLeft + size + 1];
      openBlockCount += block.some((cell) => holes.has(cell)) ? 0 : 1;
    }
  }
  return openBlockCount / (size - 1) ** 2;
}

export function measureHitofudePuzzleHoleLayout(
  board: HitofudePuzzleBoard,
): HitofudePuzzleHoleLayout {
  return {
    holeCount: board.holes.length,
    largestHoleClusterSize: measureLargestHoleClusterSize(board),
    quadrantsWithHolesCount: countQuadrantsWithHoles(board),
    openBlockRatio: measureOpenBlockRatio(board),
  };
}

export function countHitofudePuzzleHoleLayoutViolations(
  board: HitofudePuzzleBoard,
): number {
  const criteria = hitofudePuzzleHoleLayoutCriteria;
  const layout = measureHitofudePuzzleHoleLayout(board);
  const cellCount = board.size * board.size;
  const minimumHoleCount = Math.ceil(criteria.holeRatio.minimum * cellCount);
  const maximumHoleCount = Math.floor(criteria.holeRatio.maximum * cellCount);
  let violations =
    Math.max(0, minimumHoleCount - layout.holeCount) +
    Math.max(0, layout.holeCount - maximumHoleCount) +
    Math.max(
      0,
      layout.largestHoleClusterSize - criteria.maximumHoleClusterSize,
    );
  if (layout.holeCount >= criteria.quadrantRuleMinimumHoleCount) {
    violations += Math.max(
      0,
      criteria.minimumQuadrantsWithHoles - layout.quadrantsWithHolesCount,
    );
  }
  if (layout.openBlockRatio < criteria.minimumOpenBlockRatio) {
    violations += Math.ceil(
      (criteria.minimumOpenBlockRatio - layout.openBlockRatio) *
        OPEN_BLOCK_SHORTAGE_SCALE,
    );
  }
  return violations;
}
