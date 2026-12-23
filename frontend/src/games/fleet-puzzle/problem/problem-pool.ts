import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import {
  assertFleetPuzzleProblem,
  FLEET_PUZZLE_GENERATOR_VERSION,
  type FleetPuzzleIdentifiedProblem,
  type FleetPuzzleProblemIdentity,
  type FleetPuzzleSolveWorkload,
  isFleetPuzzleBoardSize,
} from "@/games/fleet-puzzle/problem/problem";
import {
  type FleetPuzzleBoard,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  createBoardSizeFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import {
  createProblemId,
  createProblemPoolIndex,
  type ProblemId,
} from "@/games/problem-id";

/**
 * - `candidateNumber`: レベル × 1,000,000 + そのレベルの流れの中の番号。identity の seed にする。
 * - `encodedBoard`: 盤面の記法（`parseFleetPuzzleBoard`）。
 */
export type FleetPuzzleProblemPoolEntry = readonly [
  candidateNumber: number,
  encodedBoard: string,
];

export type FleetPuzzlePooledProblem = FleetPuzzleIdentifiedProblem & {
  workload: FleetPuzzleSolveWorkload;
};

const levels = {
  "1": [
    [1000000, "6x6|322111|401311|213202|............~.......L..............."],
  ],
  "2": [
    [
      2000860,
      "7x7|3322111|2112313|2123221|...R..................R..............~...........",
    ],
  ],
  "3": [
    [
      3000567,
      "9x9|4332221111|230215223|122411423|.................................T...............R...........................L...",
    ],
  ],
  "4": [
    [
      4000034,
      "9x9|543322111|124234132|150240604|..........M......................................B............M.........~........",
    ],
  ],
  "5": [
    [
      5000028,
      "10x10|5433222111|4132431114|2123615040|..........................M.............................B.............O...........................~.",
    ],
  ],
} as const satisfies Record<
  FleetPuzzleDifficulty,
  readonly FleetPuzzleProblemPoolEntry[]
>;

function toIdentity(
  candidateNumber: number,
  { size }: FleetPuzzleBoard,
): FleetPuzzleProblemIdentity {
  if (!isFleetPuzzleBoardSize(size)) {
    throw new RangeError(`Unsupported Fleet Puzzle board size: ${size}`);
  }
  return {
    generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: { size },
  };
}

export function toFleetPuzzlePooledProblem([
  candidateNumber,
  encodedBoard,
]: FleetPuzzleProblemPoolEntry): FleetPuzzlePooledProblem {
  const board = parseFleetPuzzleBoard(encodedBoard);
  const problem = { board };
  assertFleetPuzzleProblem(problem);
  return {
    problem,
    identity: toIdentity(candidateNumber, board),
    workload: {
      hiddenCellCount: board.givens.filter((given) => given === null).length,
    },
  };
}

export function listFleetPuzzlePoolEntries(
  difficulty: FleetPuzzleDifficulty,
): readonly FleetPuzzleProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex<
  FleetPuzzleDifficulty,
  FleetPuzzleProblemPoolEntry
>(levels, function toPoolIdentity([candidateNumber, encodedBoard]) {
  return toIdentity(candidateNumber, parseFleetPuzzleBoard(encodedBoard));
});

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

export type FleetPuzzleProblemFeatures = {
  size: number;
};

export function findFleetPuzzlePoolProblemFeatures(
  difficulty: FleetPuzzleDifficulty,
  problemId: string,
): FleetPuzzleProblemFeatures | null {
  const entry = findFleetPuzzlePoolEntryByProblemId(difficulty, problemId);
  return entry ? { size: parseFleetPuzzleBoard(entry[1]).size } : null;
}

export const fleetPuzzleProblemFeatureAxes = [
  {
    id: "board-size",
    getValue({ size }) {
      return createBoardSizeFeatureValue(size, size);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<FleetPuzzleProblemFeatures>[];

export type FleetPuzzleProblemFeatureAxisId =
  (typeof fleetPuzzleProblemFeatureAxes)[number]["id"];
