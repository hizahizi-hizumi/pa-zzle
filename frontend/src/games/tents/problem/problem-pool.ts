import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import {
  assertTentsProblem,
  TENTS_GENERATOR_VERSION,
  type TentsGenerationConditions,
  type TentsIdentifiedProblem,
  type TentsProblemIdentity,
  type TentsSolveWorkload,
  type TentsTreePlacement,
} from "@/games/tents/problem/problem";
import problemPoolJson from "@/games/tents/problem/problem-pool.json";
import {
  listTentsSurroundingIndices,
  parseTentsSolvedLayout,
  type TentsBoard,
  type TentsPlacements,
  type TentsSolvedLayout,
} from "@/games/tents/puzzle/board";
import { listTentsPairs } from "@/games/tents/puzzle/rules";

const treePlacementByCode = {
  r: "random",
  s: "shared",
  a: "apart",
} as const satisfies Record<string, TentsTreePlacement>;

export type TentsTreePlacementCode = keyof typeof treePlacementByCode;

const codeByTreePlacement = Object.fromEntries(
  Object.entries(treePlacementByCode).map(([code, placement]) => [
    placement,
    code,
  ]),
) as Record<TentsTreePlacement, TentsTreePlacementCode>;

/** `encodedLayout` は、木と、その木のテントの書き方（`encodeTentsLayout`）。 */
export type TentsProblemPoolEntry = readonly [
  candidateNumber: number,
  size: number,
  treePlacementCode: TentsTreePlacementCode,
  encodedLayout: string,
  basicRoundCount: number,
  stallCount: number,
  combiningStallCount: number,
];

export type TentsPooledProblem = TentsIdentifiedProblem & {
  workload: TentsSolveWorkload;
};

export type TentsProblemPool = {
  generatorVersion: typeof TENTS_GENERATOR_VERSION;
  levels: Record<TentsDifficulty, readonly TentsProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as TentsProblemPool;

const treeNotations =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz01234567";
const gapNotation = ".";

/** 木から見たテントの向き。 */
const tentDirections = ["up", "right", "down", "left"] as const;

type TentDirection = (typeof tentDirections)[number];

/** `gapNotation` 1字で進むマスの数。木1本の字で表せる間隔は、これより小さい。 */
const gapCellCount = treeNotations.length / tentDirections.length;

function getTentOffset(size: number, direction: TentDirection): number {
  return { up: -size, right: 1, down: size, left: -1 }[direction];
}

/**
 * 答えまで書いた盤面を、木1本につき1字で書く。前の木からの間隔（行優先の番号の差 − 1）と、その木のテントの向きを1字にし、
 * 間隔が15以上なら、15マス進む `.` を先に書く。外の数字は答えのテントから数え直せるので書かない。
 */
export function encodeTentsLayout(
  board: TentsBoard,
  solution: TentsPlacements,
): string {
  let nextCell = 0;
  return [...listTentsPairs(board, solution)]
    .sort((left, right) => left.treeIndex - right.treeIndex)
    .map(function encodeTree({ treeIndex, tentIndex }) {
      const gap = treeIndex - nextCell;
      nextCell = treeIndex + 1;
      const directionIndex = tentDirections.findIndex(
        (direction) =>
          treeIndex + getTentOffset(board.size, direction) === tentIndex,
      );
      const notation =
        treeNotations[
          (gap % gapCellCount) * tentDirections.length + directionIndex
        ];
      return (
        gapNotation.repeat(Math.floor(gap / gapCellCount)) + (notation ?? "")
      );
    })
    .join("");
}

type EncodedTree = { treeIndex: number; tentDirection: TentDirection };

function listEncodedTrees(encodedLayout: string): EncodedTree[] {
  const trees: EncodedTree[] = [];
  let nextCell = 0;
  for (const notation of encodedLayout) {
    if (notation === gapNotation) {
      nextCell += gapCellCount;
      continue;
    }
    const code = treeNotations.indexOf(notation);
    const tentDirection = tentDirections[code % tentDirections.length];
    if (code < 0 || !tentDirection) {
      throw new RangeError(`Unknown Tents tree notation: ${notation}`);
    }
    const treeIndex = nextCell + Math.floor(code / tentDirections.length);
    trees.push({ treeIndex, tentDirection });
    nextCell = treeIndex + 1;
  }
  return trees;
}

export function decodeTentsLayout(
  size: number,
  encodedLayout: string,
): TentsSolvedLayout {
  const cells = Array<string>(size * size).fill(".");
  for (const { treeIndex, tentDirection } of listEncodedTrees(encodedLayout)) {
    cells[treeIndex] = "T";
    cells[treeIndex + getTentOffset(size, tentDirection)] = "A";
  }
  return parseTentsSolvedLayout(
    Array.from({ length: size }, (_, row) =>
      cells.slice(row * size, (row + 1) * size).join(""),
    ),
  );
}

function countEncodedTrees(encodedLayout: string): number {
  return encodedLayout.replaceAll(gapNotation, "").length;
}

export function toTentsPoolEntry(
  { seed, conditions }: TentsProblemIdentity,
  { board, solution }: TentsSolvedLayout,
  { basicRoundCount, stallCount, combiningStallCount }: TentsSolveWorkload,
): TentsProblemPoolEntry {
  return [
    Number(seed),
    conditions.size,
    codeByTreePlacement[conditions.treePlacement],
    encodeTentsLayout(board, solution),
    basicRoundCount,
    stallCount,
    combiningStallCount,
  ];
}

export function toTentsPoolIdentity([
  candidateNumber,
  size,
  treePlacementCode,
  encodedLayout,
]: TentsProblemPoolEntry): TentsProblemIdentity {
  return {
    generatorVersion: TENTS_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: {
      size,
      treeCount: countEncodedTrees(encodedLayout),
      treePlacement: treePlacementByCode[treePlacementCode],
    },
  };
}

export function toTentsPooledProblem(
  entry: TentsProblemPoolEntry,
): TentsPooledProblem {
  const [
    ,
    size,
    ,
    encodedLayout,
    basicRoundCount,
    stallCount,
    combiningStallCount,
  ] = entry;
  const problem = { board: decodeTentsLayout(size, encodedLayout).board };
  assertTentsProblem(problem);
  return {
    problem,
    identity: toTentsPoolIdentity(entry),
    workload: {
      treeCount: countEncodedTrees(encodedLayout),
      basicRoundCount,
      stallCount,
      combiningStallCount,
    },
  };
}

export function listTentsPoolEntries(
  difficulty: TentsDifficulty,
): readonly TentsProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toTentsPoolIdentity,
);

export function listTentsPoolProblemIds(
  difficulty: TentsDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findTentsPoolEntryByProblemId(
  difficulty: TentsDifficulty,
  problemId: string,
): TentsProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, TentsProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, TentsProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [String(entry[0]), entry]),
  );
  return entriesBySeed;
}

export function findTentsPoolEntry(
  identity: TentsProblemIdentity,
): TentsProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(identity.seed);
  if (!entry) {
    return null;
  }
  const { conditions } = toTentsPoolIdentity(entry);
  const matches = (
    Object.keys(conditions) as (keyof TentsGenerationConditions)[]
  ).every((key) => conditions[key] === identity.conditions[key]);
  return matches ? entry : null;
}

/** `isolatedTreeCount` は、まわり8マスにほかの木が無い木の本数。多いほど、木がばらけている。 */
export type TentsProblemFeatures = {
  size: number;
  treeCount: number;
  isolatedTreeCount: number;
};

export function measureTentsProblemFeatures(
  size: number,
  treeIndices: readonly number[],
): TentsProblemFeatures {
  const trees = new Set(treeIndices);
  return {
    size,
    treeCount: treeIndices.length,
    isolatedTreeCount: treeIndices.filter((treeIndex) =>
      listTentsSurroundingIndices(size, treeIndex).every(
        (cellIndex) => !trees.has(cellIndex),
      ),
    ).length,
  };
}

/** 図鑑の絞り込みでレベルの全問について求めるので、盤面を作り直さず、記法から木の場所だけを読む。 */
export function findTentsPoolProblemFeatures(
  difficulty: TentsDifficulty,
  problemId: string,
): TentsProblemFeatures | null {
  const entry = findTentsPoolEntryByProblemId(difficulty, problemId);
  return entry
    ? measureTentsProblemFeatures(
        entry[1],
        listEncodedTrees(entry[3]).map(({ treeIndex }) => treeIndex),
      )
    : null;
}

export const tentsProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
  {
    id: "tree-count",
    getValue({ treeCount }) {
      return createCountFeatureValue(treeCount);
    },
  },
  {
    id: "isolated-tree-count",
    getValue({ isolatedTreeCount }) {
      return createCountFeatureValue(isolatedTreeCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<TentsProblemFeatures>[];

export type TentsProblemFeatureAxisId =
  (typeof tentsProblemFeatureAxes)[number]["id"];
