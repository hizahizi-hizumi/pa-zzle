import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import {
  assertRopeUntangleProblem,
  ROPE_UNTANGLE_GENERATOR_VERSION,
  type RopeUntangleIdentifiedProblem,
  type RopeUntangleProblem,
  type RopeUntangleProblemIdentity,
} from "@/games/rope-untangle/problem/problem";
import problemPoolJson from "@/games/rope-untangle/problem/problem-pool.json";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { countRopeCrossings } from "@/games/rope-untangle/puzzle/rules";

/** 問題を作るときに測った、解く作業と読みの量。数え方は `RopeUntangleDifficultyFeatures` と同じ。 */
export type RopeUntangleWorkload = {
  minimumMoveCount: number;
  /** 重なりの数だけで盤の良さを見たときの、先読みの手数。 */
  lookaheadMoveCount: number;
  /** 重なりの数だけで盤の良さを見たときの、どける手の回数。 */
  setAsideMoveCount: number;
};

/** `encodedArrangement` は、始めの盤を書いた1行（`formatRopeUntangleArrangement`）。 */
export type RopeUntangleProblemPoolEntry = readonly [
  encodedArrangement: string,
  minimumMoveCount: number,
  lookaheadMoveCount: number,
  setAsideMoveCount: number,
];

export type RopeUntanglePooledProblem = RopeUntangleIdentifiedProblem & {
  workload: RopeUntangleWorkload;
};

export type RopeUntangleProblemPool = {
  generatorVersion: typeof ROPE_UNTANGLE_GENERATOR_VERSION;
  levels: Record<
    RopeUntangleDifficulty,
    readonly RopeUntangleProblemPoolEntry[]
  >;
};

const { levels } = problemPoolJson as unknown as RopeUntangleProblemPool;

export function toRopeUntanglePoolIdentity([
  encodedArrangement,
]: RopeUntangleProblemPoolEntry): RopeUntangleProblemIdentity {
  const { board, ropes } = parseRopeUntangleArrangement(encodedArrangement);
  return {
    generatorVersion: ROPE_UNTANGLE_GENERATOR_VERSION,
    seed: encodedArrangement,
    conditions: {
      holeCount: board.holeCount,
      ropeCount: ropes.length,
      pinnedEndCount: board.pinnedHoles.length,
    },
  };
}

export function toRopeUntanglePooledProblem(
  entry: RopeUntangleProblemPoolEntry,
): RopeUntanglePooledProblem {
  const [
    encodedArrangement,
    minimumMoveCount,
    lookaheadMoveCount,
    setAsideMoveCount,
  ] = entry;
  const { board, ropes } = parseRopeUntangleArrangement(encodedArrangement);
  const problem = { board, initialRopes: ropes };
  assertRopeUntangleProblem(problem);
  return {
    problem,
    identity: toRopeUntanglePoolIdentity(entry),
    workload: { minimumMoveCount, lookaheadMoveCount, setAsideMoveCount },
  };
}

export function listRopeUntanglePoolEntries(
  difficulty: RopeUntangleDifficulty,
): readonly RopeUntangleProblemPoolEntry[] {
  return levels[difficulty];
}

const poolIndex = createProblemPoolIndex(levels, toRopeUntanglePoolIdentity);

export function listRopeUntanglePoolProblemIds(
  difficulty: RopeUntangleDifficulty,
): readonly ProblemId[] {
  return poolIndex.listProblemIds(difficulty);
}

export function findRopeUntanglePoolEntryByProblemId(
  difficulty: RopeUntangleDifficulty,
  problemId: string,
): RopeUntangleProblemPoolEntry | null {
  return poolIndex.findPositionById(difficulty, problemId)?.entry ?? null;
}

export type RopeUntangleProblemFeatures = {
  ropeCount: number;
  crossingCount: number;
  pinnedEndCount: number;
};

export function readRopeUntangleProblemFeatures({
  board,
  initialRopes,
}: RopeUntangleProblem): RopeUntangleProblemFeatures {
  return {
    ropeCount: initialRopes.length,
    crossingCount: countRopeCrossings(initialRopes),
    pinnedEndCount: board.pinnedHoles.length,
  };
}

export function findRopeUntanglePoolProblemFeatures(
  difficulty: RopeUntangleDifficulty,
  problemId: string,
): RopeUntangleProblemFeatures | null {
  const entry = findRopeUntanglePoolEntryByProblemId(difficulty, problemId);
  return entry === null
    ? null
    : readRopeUntangleProblemFeatures(
        toRopeUntanglePooledProblem(entry).problem,
      );
}

export const ropeUntangleProblemFeatureAxes = [
  {
    id: "rope-count",
    getValue({ ropeCount }) {
      return createCountFeatureValue(ropeCount);
    },
  },
  {
    id: "crossing-count",
    getValue({ crossingCount }) {
      return createCountFeatureValue(crossingCount);
    },
  },
  {
    id: "pinned-end-count",
    getValue({ pinnedEndCount }) {
      return createCountFeatureValue(pinnedEndCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<RopeUntangleProblemFeatures>[];

export type RopeUntangleProblemFeatureAxisId =
  (typeof ropeUntangleProblemFeatureAxes)[number]["id"];
