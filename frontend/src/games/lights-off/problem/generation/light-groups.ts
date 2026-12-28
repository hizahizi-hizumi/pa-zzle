import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import type { LightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";

/** `availableCells` のどれか1つを押しても一緒には消せないほど離れた明かりの、いちばん多い数。必要な押す数の下限になる。 */
export type LightGroupCounter = (
  lights: CellSet,
  availableCells: CellSet,
) => number;

export function createLightGroupCounter({
  footprints,
  cellCount,
}: LightsOffReadingBoard): LightGroupCounter {
  const knownCounts = new Map<CellSet, number>();
  const knownNeighbors = footprints.map(() => new Map<CellSet, CellSet>());

  /** `cellIndex` と、1回の押しで一緒に変えられるマス。 */
  function listPressedTogether(
    cellIndex: number,
    availableCells: CellSet,
  ): CellSet {
    const choices = footprints[cellIndex]! & availableCells;
    const known = knownNeighbors[cellIndex]!.get(choices);
    if (known !== undefined) {
      return known;
    }
    const cells = listCells(choices).reduce(
      (union, choice) => union | footprints[choice]!,
      1n << BigInt(cellIndex),
    );
    knownNeighbors[cellIndex]!.set(choices, cells);
    return cells;
  }

  function countGroups(lights: CellSet, availableCells: CellSet): number {
    if (lights === emptyCellSet) {
      return 0;
    }
    const key = (lights << BigInt(cellCount)) | availableCells;
    const known = knownCounts.get(key);
    if (known !== undefined) {
      return known;
    }
    // どの明かりについても、いちばん多い組み合わせには、その明かりか、一緒に変えられる明かりのどれかが入る。
    let candidates = emptyCellSet;
    let candidateCount = Number.POSITIVE_INFINITY;
    for (const litCell of listCells(lights)) {
      const nearLights = listPressedTogether(litCell, availableCells) & lights;
      const count = countCells(nearLights);
      if (count < candidateCount) {
        candidates = nearLights;
        candidateCount = count;
        if (count === 1) {
          break;
        }
      }
    }
    let groupCount = 0;
    for (const litCell of listCells(candidates)) {
      groupCount = Math.max(
        groupCount,
        1 +
          countGroups(
            lights & ~listPressedTogether(litCell, availableCells),
            availableCells,
          ),
      );
    }
    knownCounts.set(key, groupCount);
    return groupCount;
  }

  return countGroups;
}
