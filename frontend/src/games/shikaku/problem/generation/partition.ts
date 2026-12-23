import type { ProblemRandom } from "@/games/problem-seed";
import type {
  ShikakuAreaProfile,
  ShikakuGenerationConditions,
} from "@/games/shikaku/problem/problem";
import {
  listShikakuRectangleCellIndices,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";

/** 四角のマスの数ごとの、選ぶ重み。 */
const areaWeightsByProfile = {
  small: { 2: 2, 3: 4, 4: 5, 5: 3, 6: 4, 8: 1 },
  medium: { 3: 2, 4: 4, 5: 2, 6: 5, 8: 4, 9: 2, 10: 1, 12: 1 },
  large: { 4: 2, 6: 4, 8: 5, 9: 4, 10: 3, 12: 5, 15: 2, 16: 2 },
  "extra-large": {
    6: 2,
    8: 3,
    9: 2,
    10: 2,
    12: 5,
    15: 2,
    16: 3,
    18: 3,
    20: 2,
    24: 1,
  },
} as const satisfies Record<ShikakuAreaProfile, Record<number, number>>;

const partitionAttemptCount = 60;

type WeightedRectangle = {
  rectangle: ShikakuRectangle;
  cellIndices: readonly number[];
  weight: number;
};

/** 細長い四角は、数字の読みがいが少ないので選びにくくする。 */
function getSlendernessFactor({ height, width }: ShikakuRectangle): number {
  const shortSide = Math.min(height, width);
  const longSide = Math.max(height, width);
  if (shortSide === 1 && longSide >= 5) {
    return 0.35;
  }
  return longSide / shortSide >= 4 ? 0.6 : 1;
}

function listWeightedRectangles({
  rows,
  columns,
  areaProfile,
}: ShikakuGenerationConditions): WeightedRectangle[] {
  const board = { columns };
  const candidates: WeightedRectangle[] = [];
  for (const [areaKey, areaWeight] of Object.entries(
    areaWeightsByProfile[areaProfile],
  )) {
    const area = Number(areaKey);
    for (let height = 1; height <= rows; height += 1) {
      const width = area / height;
      if (!Number.isInteger(width) || width > columns) {
        continue;
      }
      for (let top = 0; top + height <= rows; top += 1) {
        for (let left = 0; left + width <= columns; left += 1) {
          const rectangle = { top, left, height, width };
          candidates.push({
            rectangle,
            cellIndices: listShikakuRectangleCellIndices(board, rectangle),
            weight: (areaWeight * getSlendernessFactor(rectangle)) / area,
          });
        }
      }
    }
  }
  return candidates;
}

type RectanglesByCell = readonly (readonly WeightedRectangle[])[];

// 同じ生成条件の候補を何十万個も作るので、条件から決まる四角の一覧は1度だけ作る。
const rectanglesByCellCache = new Map<string, RectanglesByCell>();

function getRectanglesByCell(
  conditions: ShikakuGenerationConditions,
): RectanglesByCell {
  const { rows, columns, areaProfile } = conditions;
  const key = `${rows}x${columns}:${areaProfile}`;
  const cached = rectanglesByCellCache.get(key);
  if (cached) {
    return cached;
  }
  const rectanglesByCell: WeightedRectangle[][] = Array.from(
    { length: rows * columns },
    () => [],
  );
  for (const candidate of listWeightedRectangles(conditions)) {
    for (const cellIndex of candidate.cellIndices) {
      rectanglesByCell[cellIndex]?.push(candidate);
    }
  }
  rectanglesByCellCache.set(key, rectanglesByCell);
  return rectanglesByCell;
}

/** 空いている隣が最も少ない空きマス。同じ数のマスからは等しい確率で選ぶ。空きが無ければ `null`。 */
function pickTightestFreeCell(
  isFree: Uint8Array,
  columns: number,
  random: ProblemRandom,
): number | null {
  let tightest: number[] = [];
  let fewest = Number.POSITIVE_INFINITY;
  for (let cellIndex = 0; cellIndex < isFree.length; cellIndex += 1) {
    if (isFree[cellIndex] === 0) {
      continue;
    }
    const column = cellIndex % columns;
    const freeNeighborCount =
      (isFree[cellIndex - columns] ?? 0) +
      (isFree[cellIndex + columns] ?? 0) +
      (column > 0 ? isFree[cellIndex - 1]! : 0) +
      (column < columns - 1 ? isFree[cellIndex + 1]! : 0);
    if (freeNeighborCount < fewest) {
      fewest = freeNeighborCount;
      tightest = [];
    }
    if (freeNeighborCount === fewest) {
      tightest.push(cellIndex);
    }
  }
  return tightest[Math.floor(random() * tightest.length)] ?? null;
}

function pickWeighted(
  candidates: readonly WeightedRectangle[],
  random: ProblemRandom,
): WeightedRectangle | null {
  const total = candidates.reduce((sum, { weight }) => sum + weight, 0);
  let rest = random() * total;
  for (const candidate of candidates) {
    rest -= candidate.weight;
    if (rest < 0) {
      return candidate;
    }
  }
  return candidates.at(-1) ?? null;
}

function tryPartition(
  { rows, columns }: ShikakuGenerationConditions,
  rectanglesByCell: RectanglesByCell,
  random: ProblemRandom,
): ShikakuRectangle[] | null {
  const isFree = new Uint8Array(rows * columns).fill(1);
  const rectangles: ShikakuRectangle[] = [];
  while (true) {
    const cellIndex = pickTightestFreeCell(isFree, columns, random);
    if (cellIndex === null) {
      return rectangles;
    }
    const fitting = rectanglesByCell[cellIndex]!.filter(({ cellIndices }) =>
      cellIndices.every((index) => isFree[index] === 1),
    );
    const picked = pickWeighted(fitting, random);
    if (!picked) {
      return null;
    }
    rectangles.push(picked.rectangle);
    for (const index of picked.cellIndices) {
      isFree[index] = 0;
    }
  }
}

/** 盤面を、`areaProfile` のマスの数の四角で余りなく敷き詰める。何度か試しても余りが出れば `null`。 */
export function partitionShikakuBoard(
  conditions: ShikakuGenerationConditions,
  random: ProblemRandom,
): ShikakuRectangle[] | null {
  const rectanglesByCell = getRectanglesByCell(conditions);
  for (let attempt = 0; attempt < partitionAttemptCount; attempt += 1) {
    const rectangles = tryPartition(conditions, rectanglesByCell, random);
    if (rectangles) {
      return rectangles;
    }
  }
  return null;
}
