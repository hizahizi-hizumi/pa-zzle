import {
  type CellSet,
  emptyCellSet,
  getHighestCell,
  listCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  countLightsOffCells,
  isLightsOffPressableCell,
  type LightsOffBoard,
} from "@/games/lights-off/puzzle/board";
import { listLightsOffAffectedCells } from "@/games/lights-off/puzzle/rules";

type Combination = {
  /** `presses` を押すと入れ替わるマス。 */
  affected: CellSet;
  presses: CellSet;
};

/** 1回の押しで変わるマスの最大の数。 */
export const LARGEST_FOOTPRINT_CELL_COUNT = 5;

/**
 * 解法器が読む盤。
 * - `footprints`: マスの番号ごとの、そのマスを押すと入れ替わるマス。穴では空。
 * - `basis`: 押し方を掃き出した組。キーは、入れ替わるマスのうちいちばん大きい番号。
 * - `unchangingPresses`: 押しても明かりが変わらない押し方の全部。何も押さない押し方を含む。
 */
export type LightsOffReadingBoard = {
  size: number;
  cellCount: number;
  pressableCells: CellSet;
  footprints: readonly CellSet[];
  basis: ReadonlyMap<number, Combination>;
  unchangingPresses: readonly CellSet[];
};

function reduceCombination(
  combination: Combination,
  basis: ReadonlyMap<number, Combination>,
): Combination {
  let { affected, presses } = combination;
  while (affected !== emptyCellSet) {
    const pivot = basis.get(getHighestCell(affected));
    if (pivot === undefined) {
      break;
    }
    affected ^= pivot.affected;
    presses ^= pivot.presses;
  }
  return { affected, presses };
}

export function createLightsOffReadingBoard(
  board: LightsOffBoard,
): LightsOffReadingBoard {
  const cellCount = countLightsOffCells(board);
  const cellIndices = Array.from({ length: cellCount }, (_, index) => index);
  const pressableCellIndices = cellIndices.filter((cellIndex) =>
    isLightsOffPressableCell(board, cellIndex),
  );
  const footprints = cellIndices.map((cellIndex) =>
    toCellSet(listLightsOffAffectedCells(board, cellIndex)),
  );
  const basis = new Map<number, Combination>();
  let unchangingPresses: CellSet[] = [emptyCellSet];
  for (const cellIndex of pressableCellIndices) {
    const { affected, presses } = reduceCombination(
      { affected: footprints[cellIndex]!, presses: toCellSet([cellIndex]) },
      basis,
    );
    if (affected === emptyCellSet) {
      unchangingPresses = unchangingPresses.flatMap((cells) => [
        cells,
        cells ^ presses,
      ]);
    } else {
      basis.set(getHighestCell(affected), { affected, presses });
    }
  }
  return {
    size: board.size,
    cellCount,
    pressableCells: toCellSet(pressableCellIndices),
    footprints,
    basis,
    unchangingPresses,
  };
}

/** 消えた盤で `presses` を押してできる明かり。同じ押し方で、その明かりを全部消せる。 */
export function getLightsMadeByPresses(
  { footprints }: LightsOffReadingBoard,
  presses: CellSet,
): CellSet {
  return listCells(presses).reduce(
    (lights, cellIndex) => lights ^ footprints[cellIndex]!,
    emptyCellSet,
  );
}

/** `lights` を全部消す押し方の1つ。消せない明かりでは `null`。 */
export function findLightsOffSolution(
  { basis }: LightsOffReadingBoard,
  lights: CellSet,
): CellSet | null {
  const { affected, presses } = reduceCombination(
    { affected: lights, presses: emptyCellSet },
    basis,
  );
  return affected === emptyCellSet ? presses : null;
}

/** `solution` と同じ明かりを消す押し方の全部。 */
export function listEquivalentSolutions(
  { unchangingPresses }: LightsOffReadingBoard,
  solution: CellSet,
): CellSet[] {
  return unchangingPresses.map((cells) => solution ^ cells);
}
