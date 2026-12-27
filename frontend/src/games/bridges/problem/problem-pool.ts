import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { BridgesDifficulty } from "@/games/bridges/difficulty";
import {
  assertBridgesProblem,
  type BRIDGES_GENERATOR_VERSION,
  type BridgesGenerationConditions,
  type BridgesIdentifiedProblem,
  type BridgesProblem,
  type BridgesProblemIdentity,
  createBridgesProblemIdentity,
  isBridgesGenerationConditions,
} from "@/games/bridges/problem/problem";
import problemPoolJson from "@/games/bridges/problem/problem-pool.json";
import type { BridgesBoard, BridgesIsland } from "@/games/bridges/puzzle/board";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

export type BridgesProblemPoolEntry = readonly [
  size: number,
  densityPercent: number,
  doubleBridgePercent: number,
  extraBridgePercent: number,
  splitPercent: number,
  refinementSteps: number,
  refinementGoal: string,
  candidateIndex: number,
  encodedIslands: string,
  clues: string,
  countRoundCount: number,
  connectivityRoundCount: number,
  countReasoningUndecidedEdgeCount: number,
  trialBacktrackCount: number,
  lookaheadRoundCount: number,
  crossingBlockCount: number,
  pointSymmetric: number,
];

export type BridgesPoolAnalysis = {
  countRoundCount: number;
  connectivityRoundCount: number;
  countReasoningUndecidedEdgeCount: number;
  trialBacktrackCount: number;
  lookaheadRoundCount: number;
  crossingBlockCount: number;
};

export type BridgesPooledProblem = BridgesIdentifiedProblem & {
  analysis: BridgesPoolAnalysis;
};

export type BridgesProblemPool = {
  generatorVersion: typeof BRIDGES_GENERATOR_VERSION;
  levels: Record<BridgesDifficulty, readonly BridgesProblemPoolEntry[]>;
};

const problemPool = problemPoolJson as unknown as BridgesProblemPool;

const bitsPerHexDigit = 4;

function countIslandHexDigits(size: number): number {
  return Math.ceil((size * size) / bitsPerHexDigit);
}

export function encodeBridgesPoolIslands(board: BridgesBoard): string {
  const occupied = new Set(
    board.islands.map(({ row, column }) => row * board.width + column),
  );
  let encoded = "";
  for (
    let offset = 0;
    offset < board.width * board.height;
    offset += bitsPerHexDigit
  ) {
    let digit = 0;
    for (let bit = 0; bit < bitsPerHexDigit; bit += 1) {
      digit = (digit << 1) | (occupied.has(offset + bit) ? 1 : 0);
    }
    encoded += digit.toString(16);
  }
  return encoded;
}

export function encodeBridgesPoolClues(board: BridgesBoard): string {
  return board.islands.map(({ clue }) => String(clue)).join("");
}

export function decodeBridgesPoolProblem(
  size: number,
  encodedIslands: string,
  clues: string,
): BridgesProblem {
  if (
    !/^[0-9a-f]+$/.test(encodedIslands) ||
    encodedIslands.length !== countIslandHexDigits(size)
  ) {
    throw new RangeError(
      `Bridges pool islands must be ${countIslandHexDigits(size)} lowercase hex digits`,
    );
  }
  const cells = Array.from(encodedIslands).flatMap((character) => {
    const digit = Number.parseInt(character, 16);
    return Array.from(
      { length: bitsPerHexDigit },
      (_, bit) => ((digit >> (bitsPerHexDigit - 1 - bit)) & 1) === 1,
    );
  });
  if (cells.slice(size * size).some(Boolean)) {
    throw new RangeError("Bridges pool islands have padding bits");
  }
  const positions = cells.flatMap((occupied, cell) => (occupied ? [cell] : []));
  if (!/^[1-8]*$/.test(clues) || clues.length !== positions.length) {
    throw new RangeError("Bridges pool clues must be one digit per island");
  }
  const islands: BridgesIsland[] = positions.map((cell, index) => ({
    row: Math.floor(cell / size),
    column: cell % size,
    clue: Number(clues[index]),
  }));
  const problem: BridgesProblem = { width: size, height: size, islands };
  assertBridgesProblem(problem);
  return problem;
}

export function toBridgesPoolIdentity(
  entry: BridgesProblemPoolEntry,
): BridgesProblemIdentity {
  const [
    size,
    densityPercent,
    doubleBridgePercent,
    extraBridgePercent,
    splitPercent,
    refinementSteps,
    refinementGoal,
    candidateIndex,
  ] = entry;
  const conditions = {
    size,
    islandDensity: densityPercent / 100,
    doubleBridgeRate: doubleBridgePercent / 100,
    extraBridgeRate: extraBridgePercent / 100,
    splitRate: splitPercent / 100,
    refinementSteps,
    refinementGoal,
    layoutSymmetry: entry[16] === 1 ? "point" : "none",
  };
  if (!isBridgesGenerationConditions(conditions)) {
    throw new RangeError(
      `Unsupported Bridges generation conditions: ${JSON.stringify(conditions)}`,
    );
  }
  return createBridgesProblemIdentity(conditions, candidateIndex);
}

export function toBridgesPoolAnalysis(
  entry: BridgesProblemPoolEntry,
): BridgesPoolAnalysis {
  const [
    ,
    ,
    ,
    ,
    ,
    ,
    ,
    ,
    ,
    ,
    countRoundCount,
    connectivityRoundCount,
    countReasoningUndecidedEdgeCount,
    trialBacktrackCount,
    lookaheadRoundCount,
    crossingBlockCount,
  ] = entry;
  return {
    countRoundCount,
    connectivityRoundCount,
    countReasoningUndecidedEdgeCount,
    trialBacktrackCount,
    lookaheadRoundCount,
    crossingBlockCount,
  };
}

export function toBridgesPooledProblem(
  entry: BridgesProblemPoolEntry,
): BridgesPooledProblem {
  const [size, , , , , , , , encodedIslands, clues] = entry;
  return {
    problem: decodeBridgesPoolProblem(size, encodedIslands, clues),
    identity: toBridgesPoolIdentity(entry),
    analysis: toBridgesPoolAnalysis(entry),
  };
}

export function listBridgesPoolEntries(
  difficulty: BridgesDifficulty,
): readonly BridgesProblemPoolEntry[] {
  return problemPool.levels[difficulty];
}

const poolIndex = createProblemPoolIndex(
  problemPool.levels,
  toBridgesPoolIdentity,
);

export function findBridgesPoolEntryByProblemId(
  difficulty: BridgesDifficulty,
  problemId: string,
): BridgesProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

let entriesBySeed: ReadonlyMap<string, BridgesProblemPoolEntry> | undefined;

function getEntriesBySeed(): ReadonlyMap<string, BridgesProblemPoolEntry> {
  entriesBySeed ??= new Map(
    Object.values(problemPool.levels)
      .flat()
      .map((entry) => [toBridgesPoolIdentity(entry).seed, entry]),
  );
  return entriesBySeed;
}

function isSameGenerationConditions(
  left: BridgesGenerationConditions,
  right: BridgesGenerationConditions,
): boolean {
  return (
    left.size === right.size &&
    left.islandDensity === right.islandDensity &&
    left.doubleBridgeRate === right.doubleBridgeRate &&
    left.extraBridgeRate === right.extraBridgeRate &&
    left.splitRate === right.splitRate &&
    left.refinementSteps === right.refinementSteps &&
    left.layoutSymmetry === right.layoutSymmetry
  );
}

export function findBridgesPoolEntry(
  identity: BridgesProblemIdentity,
): BridgesProblemPoolEntry | null {
  if (identity.generatorVersion !== problemPool.generatorVersion) {
    return null;
  }
  const entry = getEntriesBySeed().get(identity.seed);
  return entry &&
    isSameGenerationConditions(
      toBridgesPoolIdentity(entry).conditions,
      identity.conditions,
    )
    ? entry
    : null;
}

export function listBridgesPoolProblemIds(
  difficulty: BridgesDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export type BridgesProblemFeatures = {
  size: number;
  islandCount: number;
};

export function findBridgesPoolProblemFeatures(
  difficulty: BridgesDifficulty,
  problemId: string,
): BridgesProblemFeatures | null {
  const entry = findBridgesPoolEntryByProblemId(difficulty, problemId);
  if (!entry) {
    return null;
  }
  const [size, , , , , , , , , clues] = entry;
  return { size, islandCount: clues.length };
}

export const bridgesProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
  {
    id: "island-count",
    getValue({ islandCount }) {
      return createCountFeatureValue(islandCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<BridgesProblemFeatures>[];

export type BridgesProblemFeatureAxisId =
  (typeof bridgesProblemFeatureAxes)[number]["id"];
