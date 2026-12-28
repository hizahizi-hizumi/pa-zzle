import {
  type CellSet,
  emptyCellSet,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import type { LightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";

/**
 * 明かりの偶奇から分かること。
 * - `availableCells`: まだ押すかもしれないマス。
 * - `forcedCells`: そのうち、必ず押すマス。
 * - `isContradictory`: 点いているのに、変えられるマスが残っていないマスがある。
 */
export type LightsOffParity = {
  availableCells: CellSet;
  forcedCells: CellSet;
  isContradictory: boolean;
};

export type LightsOffParityRules = {
  usesUnlitCells: boolean;
  /** まだ1つも押していない集まりのうち、少なくとも1マスは押すと知っているもの。 */
  pressedAtLeastOnce: readonly CellSet[];
};

/**
 * 点いているマスを変えられるマスは奇数か所、消えているマスを変えられるマスは偶数か所を押す。
 * だから、変えられるマスが1つしか残っていなければ、点いているマスではそこを押し、消えているマスではそこを押さない。
 */
export function followLightsOffParity(
  { pressableCells, footprints }: LightsOffReadingBoard,
  lights: CellSet,
  initialAvailableCells: CellSet,
  { usesUnlitCells, pressedAtLeastOnce }: LightsOffParityRules,
): LightsOffParity {
  const litCells = listCells(lights);
  const unlitCells = usesUnlitCells ? listCells(pressableCells & ~lights) : [];
  let availableCells = initialAvailableCells;
  let hasChanged = true;
  while (hasChanged) {
    hasChanged = false;
    for (const cellIndex of unlitCells) {
      const choices = footprints[cellIndex]! & availableCells;
      if (choices !== emptyCellSet && isSingleCell(choices)) {
        availableCells &= ~choices;
        hasChanged = true;
      }
    }
  }
  let forcedCells = emptyCellSet;
  let isContradictory = false;
  for (const choices of [
    ...litCells.map((cellIndex) => footprints[cellIndex]! & availableCells),
    ...pressedAtLeastOnce.map((cells) => cells & availableCells),
  ]) {
    if (choices === emptyCellSet) {
      isContradictory = true;
    } else if (isSingleCell(choices)) {
      forcedCells |= choices;
    }
  }
  return { availableCells, forcedCells, isContradictory };
}

function isSingleCell(cells: CellSet): boolean {
  return (cells & (cells - 1n)) === emptyCellSet;
}
