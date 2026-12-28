import {
  type CellSet,
  emptyCellSet,
  hasCell,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import type { LightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import { getLightsOffCellPosition } from "@/games/lights-off/puzzle/board";

/**
 * 点いている明かりのすぐ先のマスを、手前の段から順に押していく手順が、1つの向きで押さないマス。
 * 手前に押せるマスが無いマスは、押すかどうかを明かりから決められないので、手順では押さない。
 * - `skippedCells`: 押さないマスの全部。
 * - `behindHoleCells`: そのうち、盤のいちばん手前の段を除いた、穴のすぐ先のマス。
 */
export type LightsOffProcedure = {
  skippedCells: CellSet;
  behindHoleCells: CellSet;
};

/** 下・上・右・左へ追う手順。 */
const procedureDirections = [
  { row: 1, column: 0 },
  { row: -1, column: 0 },
  { row: 0, column: 1 },
  { row: 0, column: -1 },
] as const;

export function listLightsOffProcedures({
  size,
  pressableCells,
}: LightsOffReadingBoard): LightsOffProcedure[] {
  return procedureDirections.map((direction) => {
    let skippedCells = emptyCellSet;
    let behindHoleCells = emptyCellSet;
    for (const cellIndex of listCells(pressableCells)) {
      const { row, column } = getLightsOffCellPosition(size, cellIndex);
      const nearRow = row - direction.row;
      const nearColumn = column - direction.column;
      const isOnNearestLine =
        nearRow < 0 || nearRow >= size || nearColumn < 0 || nearColumn >= size;
      if (
        !isOnNearestLine &&
        hasCell(pressableCells, nearRow * size + nearColumn)
      ) {
        continue;
      }
      skippedCells |= 1n << BigInt(cellIndex);
      if (!isOnNearestLine) {
        behindHoleCells |= 1n << BigInt(cellIndex);
      }
    }
    return { skippedCells, behindHoleCells };
  });
}

/**
 * 1度追うだけで全部消える向きの数。
 * 手順で押すマスは明かりから1つに決まるので、押さないマスを使わない消し方があるときだけ、その消し方のとおりに消える。
 */
export function countDirectionsClearedInFirstPass(
  procedures: readonly LightsOffProcedure[],
  solutions: readonly CellSet[],
): number {
  return procedures.filter(({ skippedCells }) =>
    solutions.some((presses) => (presses & skippedCells) === emptyCellSet),
  ).length;
}

/**
 * 穴の無い盤で覚えたとおり、いちばん手前の段の押し方だけを変えて追い直せば消える向きの数。
 * 穴のすぐ先のマスを使わない消し方があるときだけ消える。
 */
export function countDirectionsClearedByMemorizedProcedure(
  procedures: readonly LightsOffProcedure[],
  solutions: readonly CellSet[],
): number {
  return procedures.filter(({ behindHoleCells }) =>
    solutions.some((presses) => (presses & behindHoleCells) === emptyCellSet),
  ).length;
}
