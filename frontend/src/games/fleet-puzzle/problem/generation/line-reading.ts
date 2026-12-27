import {
  type FleetPuzzleReading,
  toConsistentReading,
} from "@/games/fleet-puzzle/problem/generation/basic-reading";
import {
  type CellSet,
  hasCell,
  noCells,
  toCellSet,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import type { FleetPuzzleRemainingFleet } from "@/games/fleet-puzzle/problem/generation/fleet-reading";
import type { FleetPuzzleReadingBoard } from "@/games/fleet-puzzle/problem/generation/reading-board";

function listLineCells(size: number, lineIndex: number): number[] {
  return Array.from({ length: size }, (_, position) =>
    lineIndex < size
      ? lineIndex * size + position
      : position * size + (lineIndex - size),
  );
}

/** `cells` から `count` 個を選ぶ、すべての選び方。 */
function* pickCells(
  cells: readonly number[],
  count: number,
): Generator<CellSet> {
  if (count === 0) {
    yield noCells;
    return;
  }
  for (let index = 0; index <= cells.length - count; index += 1) {
    const cell = toCellSet([cells[index] ?? 0]);
    for (const rest of pickCells(cells.slice(index + 1), count - 1)) {
      yield cell | rest;
    }
  }
}

/** 行か列の中で、続いた船のマスごとに分ける。 */
function listSegments(lineCells: readonly number[], ships: CellSet): CellSet[] {
  const segments: CellSet[] = [];
  let segment = noCells;
  for (const cellIndex of lineCells) {
    if (hasCell(ships, cellIndex)) {
      segment |= toCellSet([cellIndex]);
      continue;
    }
    if (segment !== noCells) {
      segments.push(segment);
    }
    segment = noCells;
  }
  return segment === noCells ? segments : [...segments, segment];
}

/**
 * 1行の埋め方の読み。行か列を1つだけ見て、残りの船の長さと隻数に合う埋め方を並べ、どの埋め方でも同じになるマスを決める。
 */
export function applyLineFillingReading(
  { geometry, lineClues }: FleetPuzzleReadingBoard,
  { ships, water }: FleetPuzzleReading,
  { shipCounts, candidates, foundCells }: FleetPuzzleRemainingFleet,
): FleetPuzzleReading | null {
  const { size } = geometry;
  const slots = [...candidates.values()].flat();
  let nextShips = ships;
  let nextWater = water;

  for (const [lineIndex, line] of geometry.lines.entries()) {
    const lineCells = listLineCells(size, lineIndex);
    const undecidedCells = lineCells.filter(
      (cellIndex) => !hasCell(ships | water, cellIndex),
    );
    const shipCount = lineCells.filter((cellIndex) =>
      hasCell(ships, cellIndex),
    ).length;
    const neededCount = (lineClues[lineIndex] ?? 0) - shipCount;
    if (neededCount <= 0 || neededCount >= undecidedCells.length) {
      continue;
    }
    const horizontal = lineIndex < size;
    const lengthBySegment = new Map(
      slots
        .filter(
          (slot) =>
            (slot.cells & ~line) === noCells &&
            (slot.length === 1 || slot.horizontal === horizontal),
        )
        .map(({ cells, length }) => [cells, length]),
    );
    const crossedCells = slots
      .filter((slot) => slot.length > 1 && slot.horizontal !== horizontal)
      .reduce((cells, slot) => cells | (slot.cells & line), noCells);

    function fitsRemainingFleet(filled: CellSet): boolean {
      const usedCounts = new Map<number, number>();
      for (const segment of listSegments(lineCells, filled)) {
        const crossed =
          (segment & crossedCells) !== noCells &&
          (segment & (segment - 1n)) === noCells;
        if ((segment & foundCells) !== noCells || crossed) {
          continue;
        }
        const length = lengthBySegment.get(segment);
        if (length === undefined) {
          return false;
        }
        usedCounts.set(length, (usedCounts.get(length) ?? 0) + 1);
      }
      return [...usedCounts].every(
        ([length, count]) => count <= (shipCounts.get(length) ?? 0),
      );
    }

    let filledInAll = line;
    let filledInAny = noCells;
    for (const picked of pickCells(undecidedCells, neededCount)) {
      const filled = (ships & line) | picked;
      if (fitsRemainingFleet(filled)) {
        filledInAll &= filled;
        filledInAny |= filled;
      }
    }
    if (filledInAny === noCells) {
      return null;
    }
    nextShips |= filledInAll;
    nextWater |= line & ~filledInAny;
  }
  return toConsistentReading(nextShips, nextWater);
}
