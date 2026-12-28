import {
  countLightsOffCells,
  type LightsOffBoard,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { listLightsOffAffectedCells } from "@/games/lights-off/puzzle/rules";

/** マスの番号をビットの位置にした集合。最大の盤は49マスで、`number` のビット演算の32ビットに収まらない。 */
type CellSet = bigint;

type Combination = {
  /** `presses` を押すと入れ替わるマス。 */
  affected: CellSet;
  presses: CellSet;
};

function toCellSet(cellIndices: readonly number[]): CellSet {
  return cellIndices.reduce(
    (set, cellIndex) => set | (1n << BigInt(cellIndex)),
    0n,
  );
}

function toCellFlags(set: CellSet, cellCount: number): LightsOffCellFlags {
  return Array.from(
    { length: cellCount },
    (_, cellIndex) => ((set >> BigInt(cellIndex)) & 1n) === 1n,
  );
}

function getHighestCell(set: CellSet): number {
  return set.toString(2).length - 1;
}

function countCells(set: CellSet): number {
  return set.toString(2).replaceAll("0", "").length;
}

function reduceCombination(
  combination: Combination,
  basis: ReadonlyMap<number, Combination>,
): Combination {
  let { affected, presses } = combination;
  while (affected !== 0n) {
    const pivot = basis.get(getHighestCell(affected));
    if (pivot === undefined) {
      break;
    }
    affected ^= pivot.affected;
    presses ^= pivot.presses;
  }
  return { affected, presses };
}

/**
 * 明かりを全部消す押し方のうち、押すマスがいちばん少ないものを全部返す。消せない明かりでは空。
 *
 * 押し方の重ね合わせは2を法とする連立一次方程式なので、掃き出し法で1つの押し方と、
 * 押しても明かりが変わらない組を求め、その組を重ねてできる押し方を全部比べる。
 */
export function listLightsOffMinimumSolutions(
  board: LightsOffBoard,
  lights: LightsOffCellFlags,
): LightsOffCellFlags[] {
  const cellCount = countLightsOffCells(board);
  const basis = new Map<number, Combination>();
  let unchangingPresses: CellSet[] = [0n];
  for (let cellIndex = 0; cellIndex < cellCount; cellIndex += 1) {
    const affectedCells = listLightsOffAffectedCells(board, cellIndex);
    if (affectedCells.length === 0) {
      continue;
    }
    const { affected, presses } = reduceCombination(
      { affected: toCellSet(affectedCells), presses: toCellSet([cellIndex]) },
      basis,
    );
    if (affected === 0n) {
      unchangingPresses = unchangingPresses.flatMap((set) => [
        set,
        set ^ presses,
      ]);
    } else {
      basis.set(getHighestCell(affected), { affected, presses });
    }
  }

  const { affected: remainingLights, presses: solution } = reduceCombination(
    { affected: toCellSet(listFlaggedLightsOffCells(lights)), presses: 0n },
    basis,
  );
  if (remainingLights !== 0n) {
    return [];
  }

  const solutions = unchangingPresses.map((set) => solution ^ set);
  const minimumPressCount = Math.min(...solutions.map(countCells));
  return solutions
    .filter((set) => countCells(set) === minimumPressCount)
    .map((set) => toCellFlags(set, cellCount));
}
