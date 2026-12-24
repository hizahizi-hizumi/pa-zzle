import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";
import {
  TENTS_GENERATOR_VERSION,
  type TentsGenerationConditions,
  type TentsIdentifiedProblem,
  type TentsProblemIdentity,
  type TentsTreePlacement,
} from "@/games/tents/problem/problem";
import {
  countTentsByLine,
  listTentsAdjacentIndices,
  listTentsSurroundingIndices,
  type TentsPlacement,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";

export type TentsGenerationResult =
  | (TentsIdentifiedProblem & {
      status: "generated";
      solution: TentsPlacements;
    })
  | { status: "rejected"; reason: "unplaceable" };

/** テントか木を置ききれなかったときに、続きの乱数で置き直す回数。 */
const maximumPlacementAttempts = 400;

/** くっつかないテントを、無作為の順に置けるだけ置く。 */
function pitchTents(
  size: number,
  count: number,
  random: ProblemRandom,
): number[] | null {
  const order = shuffleProblemValues(
    Array.from({ length: size * size }, (_, cellIndex) => cellIndex),
    random,
  );
  const blocked = new Set<number>();
  const tents: number[] = [];
  for (const cellIndex of order) {
    if (tents.length === count) {
      break;
    }
    if (blocked.has(cellIndex)) {
      continue;
    }
    tents.push(cellIndex);
    for (const near of listTentsSurroundingIndices(size, cellIndex)) {
      blocked.add(near);
    }
  }
  return tents.length === count ? tents : null;
}

/** 木を付けるマスを、ほかのテントにも接する数で絞る。 */
function filterTreeSpots(
  size: number,
  spots: readonly number[],
  tents: ReadonlySet<number>,
  treePlacement: TentsTreePlacement,
): readonly number[] {
  if (treePlacement === "random") {
    return spots;
  }
  const touchCounts = spots.map(
    (spot) =>
      listTentsAdjacentIndices(size, spot).filter((near) => tents.has(near))
        .length,
  );
  const preferred =
    treePlacement === "shared"
      ? Math.max(...touchCounts)
      : Math.min(...touchCounts);
  return spots.filter((_, index) => touchCounts[index] === preferred);
}

/** 無作為の順に、テントの空いている隣へ木を1本ずつ付ける。 */
function plantTrees(
  size: number,
  tentIndices: readonly number[],
  treePlacement: TentsTreePlacement,
  random: ProblemRandom,
): Set<number> | null {
  const tents = new Set(tentIndices);
  const trees = new Set<number>();
  for (const tent of shuffleProblemValues(tentIndices, random)) {
    const spots = listTentsAdjacentIndices(size, tent).filter(
      (near) => !tents.has(near) && !trees.has(near),
    );
    if (spots.length === 0) {
      return null;
    }
    trees.add(
      pickProblemValue(
        filterTreeSpots(size, spots, tents, treePlacement),
        random,
      ),
    );
  }
  return trees;
}

function placeCamp(
  { size, treeCount, treePlacement }: TentsGenerationConditions,
  random: ProblemRandom,
): { tents: readonly number[]; trees: ReadonlySet<number> } | null {
  for (let attempt = 0; attempt < maximumPlacementAttempts; attempt += 1) {
    const tents = pitchTents(size, treeCount, random);
    const trees = tents && plantTrees(size, tents, treePlacement, random);
    if (trees) {
      return { tents, trees };
    }
  }
  return null;
}

/** 難易度は指定できない。問題集の生成スクリプトが、できた問題を分類して各難易度へ振り分ける。 */
export function generateTentsProblem(
  identity: TentsProblemIdentity,
): TentsGenerationResult {
  if (identity.generatorVersion !== TENTS_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported Tents generator version: ${identity.generatorVersion}`,
    );
  }
  const { size } = identity.conditions;
  const camp = placeCamp(
    identity.conditions,
    createProblemSeededRandom(`tents:${identity.seed}`),
  );
  if (!camp) {
    return { status: "rejected", reason: "unplaceable" };
  }
  const solution = Array<TentsPlacement>(size * size).fill(null);
  for (const tent of camp.tents) {
    solution[tent] = "tent";
  }
  return {
    status: "generated",
    problem: {
      board: {
        size,
        squares: solution.map((_, cellIndex) =>
          camp.trees.has(cellIndex) ? "tree" : "ground",
        ),
        ...countTentsByLine(size, solution),
      },
    },
    identity,
    solution,
  };
}
