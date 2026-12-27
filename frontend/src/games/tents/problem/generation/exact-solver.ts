import {
  type CellSet,
  emptyCellSet,
} from "@/games/tents/problem/generation/cell-set";
import { canPairTents } from "@/games/tents/problem/generation/pairing";
import {
  getCellsAt,
  type TentsReadingBoard,
} from "@/games/tents/problem/generation/reading-board";

export type TentsSolutionCount = {
  solutionCount: number;
  nodeCount: number;
};

/** 答えが1つかを確かめるには、2つ目を見つけた所で足りる。 */
const solutionLimit = 2;

function countBits(value: number): number {
  let count = 0;
  for (let rest = value; rest !== 0; rest &= rest - 1) {
    count += 1;
  }
  return count;
}

/** 人の読みを使わず、行ごとにテントを置いて答えを数える。読みの正しさを、別の手順で確かめるために使う。 */
export function countTentsSolutions(
  board: TentsReadingBoard,
): TentsSolutionCount {
  const { size, lineTentCounts, treesideCells, treeIndices, trees } = board;
  const rowMask = (1n << BigInt(size)) - 1n;
  const rows = Array.from({ length: size }, (_, row) => {
    const available = Number((treesideCells >> BigInt(row * size)) & rowMask);
    const arrangements = Array.from(
      { length: 1 << size },
      (_row, cells) => cells,
    ).filter(
      (cells) =>
        (cells & (cells << 1)) === 0 &&
        (cells & ~available) === 0 &&
        countBits(cells) === lineTentCounts[row],
    );
    const rowTrees = treeIndices.filter(
      (tree) => Math.floor(tree / size) === row,
    );
    return { arrangements, trees: rowTrees };
  });
  const remainingByColumn = lineTentCounts.slice(size);
  let nodeCount = 0;
  let solutionCount = 0;

  function listColumns(cells: number): number[] {
    return remainingByColumn.flatMap((_, column) =>
      (cells >> column) & 1 ? [column] : [],
    );
  }

  function placeRow(row: number, previousCells: number, tents: CellSet): void {
    nodeCount += 1;
    if (row === size) {
      if (
        remainingByColumn.every((count) => count === 0) &&
        canPairTents(board, tents, trees, trees)
      ) {
        solutionCount += 1;
      }
      return;
    }
    const touched = previousCells | (previousCells << 1) | (previousCells >> 1);
    for (const cells of rows[row]?.arrangements ?? []) {
      const columns = listColumns(cells);
      if (
        (cells & touched) !== 0 ||
        columns.some((column) => remainingByColumn[column] === 0)
      ) {
        continue;
      }
      const placed = tents | (BigInt(cells) << BigInt(row * size));
      const leavesTree = rows[row - 1]?.trees.some(
        (tree) => (getCellsAt(board.adjacentCells, tree) & placed) === 0n,
      );
      if (leavesTree) {
        continue;
      }
      for (const column of columns) {
        remainingByColumn[column] = (remainingByColumn[column] ?? 0) - 1;
      }
      // 残りの行に1行おきに置いても、列の数字に届かないなら進めない。
      if (
        remainingByColumn.every(
          (count) => count <= Math.floor((size - row) / 2),
        )
      ) {
        placeRow(row + 1, cells, placed);
      }
      for (const column of columns) {
        remainingByColumn[column] = (remainingByColumn[column] ?? 0) + 1;
      }
      if (solutionCount >= solutionLimit) {
        return;
      }
    }
  }

  placeRow(0, 0, emptyCellSet);
  return { solutionCount, nodeCount };
}
