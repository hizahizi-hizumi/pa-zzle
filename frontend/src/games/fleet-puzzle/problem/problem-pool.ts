import { createProblemId, type ProblemId } from "@pa-zzle/shared/problem-id";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import {
  assertFleetPuzzleProblem,
  FLEET_PUZZLE_GENERATOR_VERSION,
  type FleetPuzzleBoardSize,
  type FleetPuzzleGenerationTier,
  type FleetPuzzleIdentifiedProblem,
  type FleetPuzzleProblemIdentity,
  type FleetPuzzleRevealPolicy,
  type FleetPuzzleSolveWorkload,
  isFleetPuzzleBoardSize,
} from "@/games/fleet-puzzle/problem/problem";
import problemPoolJson from "@/games/fleet-puzzle/problem/problem-pool.json";
import {
  type FleetPuzzleBoard,
  formatFleetPuzzleBoard,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  createBoardSizeFeatureValue,
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";

const revealPolicyByCode = {
  a: "any",
  s: "ship-first",
  f: "any-from-shown",
} as const satisfies Record<string, FleetPuzzleRevealPolicy>;

const hardestTierByCode = {
  p: "placement",
  "1": "one-step",
  "1f": "one-step-fleet",
  "2f": "two-step-fleet",
} as const satisfies Record<string, FleetPuzzleGenerationTier>;

export type FleetPuzzleRevealPolicyCode = keyof typeof revealPolicyByCode;

export type FleetPuzzleHardestTierCode = keyof typeof hardestTierByCode;

function invert<Code extends string, Value extends string>(
  valueByCode: Record<Code, Value>,
): Record<Value, Code> {
  return Object.fromEntries(
    Object.entries(valueByCode).map(([code, value]) => [value, code]),
  ) as Record<Value, Code>;
}

const codeByRevealPolicy = invert(revealPolicyByCode);
const codeByHardestTier = invert(hardestTierByCode);

/**
 * 問題集の1問。盤面は生成し直さずに遊ぶために持ち、生成条件のうち盤面から読めないものだけを符号で持つ。
 * - `candidateNumber`: レベル × 1,000,000 + そのレベルの流れの中の番号。identity の seed にする。
 * - `encodedBoard`: 盤面の記法（`parseFleetPuzzleBoard`）。
 * - `stallCount` 以降: 生成時の分析結果（`FleetPuzzleSolveWorkload`）。
 */
export type FleetPuzzleProblemPoolEntry = readonly [
  candidateNumber: number,
  encodedBoard: string,
  revealPolicyCode: FleetPuzzleRevealPolicyCode,
  hardestTierCode: FleetPuzzleHardestTierCode,
  stallCount: number,
  fleetReadingCount: number,
  lookaheadCount: number,
  deepLookaheadCount: number,
];

export type FleetPuzzlePooledProblem = FleetPuzzleIdentifiedProblem & {
  workload: FleetPuzzleSolveWorkload;
};

export type FleetPuzzleProblemPool = {
  generatorVersion: typeof FLEET_PUZZLE_GENERATOR_VERSION;
  levels: Record<FleetPuzzleDifficulty, readonly FleetPuzzleProblemPoolEntry[]>;
};

const { levels } = problemPoolJson as unknown as FleetPuzzleProblemPool;

export function toFleetPuzzlePoolEntry(
  { seed, conditions }: FleetPuzzleProblemIdentity,
  board: FleetPuzzleBoard,
  {
    stallCount,
    fleetReadingCount,
    lookaheadCount,
    deepLookaheadCount,
  }: FleetPuzzleSolveWorkload,
): FleetPuzzleProblemPoolEntry {
  return [
    Number(seed),
    formatFleetPuzzleBoard(board),
    codeByRevealPolicy[conditions.revealPolicy],
    codeByHardestTier[conditions.hardestTier],
    stallCount,
    fleetReadingCount,
    lookaheadCount,
    deepLookaheadCount,
  ];
}

/** 全問の identity と特徴をまとめて求めるので、盤面を作り直さず、記法の先頭の大きさと船の一覧だけを読む。 */
function readEncodedBoardOutline(encodedBoard: string): {
  size: FleetPuzzleBoardSize;
  fleet: string;
} {
  const [sizeNotation = "", fleet = ""] = encodedBoard.split("|");
  const size = Number.parseInt(sizeNotation, 10);
  if (!isFleetPuzzleBoardSize(size)) {
    throw new RangeError(`Unsupported Fleet Puzzle board size: ${size}`);
  }
  return { size, fleet };
}

export function toFleetPuzzlePoolIdentity([
  candidateNumber,
  encodedBoard,
  revealPolicyCode,
  hardestTierCode,
]: FleetPuzzleProblemPoolEntry): FleetPuzzleProblemIdentity {
  return {
    generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: {
      ...readEncodedBoardOutline(encodedBoard),
      revealPolicy: revealPolicyByCode[revealPolicyCode],
      hardestTier: hardestTierByCode[hardestTierCode],
    },
  };
}

export function toFleetPuzzlePooledProblem(
  entry: FleetPuzzleProblemPoolEntry,
): FleetPuzzlePooledProblem {
  const [
    ,
    encodedBoard,
    ,
    ,
    stallCount,
    fleetReadingCount,
    lookaheadCount,
    deepLookaheadCount,
  ] = entry;
  const board = parseFleetPuzzleBoard(encodedBoard);
  const problem = { board };
  assertFleetPuzzleProblem(problem);
  return {
    problem,
    identity: toFleetPuzzlePoolIdentity(entry),
    workload: {
      hiddenCellCount: board.givens.filter((given) => given === null).length,
      stallCount,
      fleetReadingCount,
      lookaheadCount,
      deepLookaheadCount,
    },
  };
}

export function listFleetPuzzlePoolEntries(
  difficulty: FleetPuzzleDifficulty,
): readonly FleetPuzzleProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toFleetPuzzlePoolIdentity);

export function listFleetPuzzlePoolProblemIds(
  difficulty: FleetPuzzleDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findFleetPuzzlePoolEntryByProblemId(
  difficulty: FleetPuzzleDifficulty,
  problemId: string,
): FleetPuzzleProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export function findFleetPuzzlePoolEntry(
  identity: FleetPuzzleProblemIdentity,
): FleetPuzzleProblemPoolEntry | null {
  const problemId = createProblemId(identity);
  for (const difficulty of Object.keys(levels) as FleetPuzzleDifficulty[]) {
    const entry = findFleetPuzzlePoolEntryByProblemId(difficulty, problemId);
    if (entry !== null) {
      return entry;
    }
  }
  return null;
}

/**
 * - `shownShipCellCount`: 最初から見えている船のマスの数。見えている海は数えない。
 * - `zeroClueCount`: 外の数字が 0 の行と列の数。
 */
export type FleetPuzzleProblemFeatures = {
  size: number;
  shownShipCellCount: number;
  zeroClueCount: number;
};

export function readFleetPuzzleEncodedBoardFeatures(
  encodedBoard: string,
): FleetPuzzleProblemFeatures {
  const [, , rowClues = "", columnClues = "", givens = ""] =
    encodedBoard.split("|");
  return {
    size: readEncodedBoardOutline(encodedBoard).size,
    shownShipCellCount: givens.replaceAll(/[.~]/g, "").length,
    zeroClueCount: Array.from(rowClues + columnClues).filter(
      (clue) => clue === "0",
    ).length,
  };
}

export function findFleetPuzzlePoolProblemFeatures(
  difficulty: FleetPuzzleDifficulty,
  problemId: string,
): FleetPuzzleProblemFeatures | null {
  const entry = findFleetPuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry ? readFleetPuzzleEncodedBoardFeatures(entry[1]) : null;
}

export const fleetPuzzleProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
  {
    id: "shown-ship-cell-count",
    getValue({ shownShipCellCount }) {
      return createCountFeatureValue(shownShipCellCount);
    },
  },
  {
    id: "zero-clue-count",
    getValue({ zeroClueCount }) {
      return createCountFeatureValue(zeroClueCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<FleetPuzzleProblemFeatures>[];

export type FleetPuzzleProblemFeatureAxisId =
  (typeof fleetPuzzleProblemFeatureAxes)[number]["id"];
