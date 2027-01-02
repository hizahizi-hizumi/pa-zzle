import { isInNumericRange, type NumericRange } from "@/games/difficulty";
import {
  type PipePuzzleLevelCombination,
  pipePuzzleLevelCombinations,
} from "@/games/pipe-puzzle/difficulty";
import {
  createPipePuzzleReadingFeatures,
  createPipePuzzleSolveWorkload,
  type PipePuzzleReadingFeatures,
} from "@/games/pipe-puzzle/problem/difficulty-analysis";
import { measureBlindSolveChance } from "@/games/pipe-puzzle/problem/generation/blind-solve";
import {
  boardOrientations,
  orientPipePuzzleBoard,
} from "@/games/pipe-puzzle/problem/generation/board-orientation";
import {
  type PipePuzzleExclusionOrder,
  type PipePuzzleReadingTrace,
  solvePipePuzzleAsHuman,
} from "@/games/pipe-puzzle/problem/generation/human-solver";
import { getPipeKindOfOpenings } from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  growPipeTree,
  type PipeTree,
  rewirePipeTree,
} from "@/games/pipe-puzzle/problem/generation/pipe-tree";
import { getPipePuzzleReadingGrid } from "@/games/pipe-puzzle/problem/generation/reading-grid";
import { createPipePuzzleInitialTurns } from "@/games/pipe-puzzle/problem/initial-turns";
import {
  PIPE_PUZZLE_GENERATOR_VERSION,
  type PipePuzzleIdentifiedProblem,
  type PipePuzzleProblemIdentity,
  type PipePuzzleSolveWorkload,
} from "@/games/pipe-puzzle/problem/problem";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
} from "@/games/problem-seed";

/** `candidateCount` は、狙ったレベルに届くか打ち切るまでに読んだ盤の数。 */
export type PipePuzzleGenerationResult = { candidateCount: number } & (
  | (PipePuzzleIdentifiedProblem & {
      status: "generated";
      workload: PipePuzzleSolveWorkload;
      trace: PipePuzzleReadingTrace;
    })
  | { status: "rejected"; reason: "candidate-limit" }
);

/** 1本の木から読む盤の数の上限を、マスの数の何倍にするか。機械の速さで問題が変わらないよう、時間では打ち切らない。 */
const CANDIDATES_PER_CELL = 30;

const newestRatios = [0, 0.5, 0.9] as const;
const rewireCounts = [1, 1, 2] as const;

// 割合の1マス分と、先読みの1段を、回数や本数の1つ分と同じくらいの重さにそろえる。
const gapWeights: Partial<Record<keyof PipePuzzleReadingFeatures, number>> = {
  shapePipeRatio: 20,
  trialPipeRatio: 20,
  straightPipeRatio: 20,
  deepestTrialStepCount: 3,
};

type Candidate = {
  tree: PipeTree;
  board: PipePuzzleBoard;
  trace: PipePuzzleReadingTrace;
  /** 読みの特徴が、レベルの範囲からどれだけ離れているか。 */
  readingGap: number;
  /** 当てずっぽうで解ける見込みの、上限からのはみ出し。測るのが重いので、読みの特徴が範囲に入ったときだけ測る。 */
  blindSolveGap: number;
};

function measureRangeGap(
  value: number,
  { minimum, maximum }: NumericRange,
): number {
  return Math.max(minimum - value, value - maximum, 0);
}

function measureReadingGap(
  features: PipePuzzleReadingFeatures,
  combination: PipePuzzleLevelCombination,
): number {
  return (
    Object.entries(features) as [keyof PipePuzzleReadingFeatures, number][]
  ).reduce(
    (gap, [key, value]) =>
      gap + measureRangeGap(value, combination[key]) * (gapWeights[key] ?? 1),
    0,
  );
}

function evaluateTree(
  tree: PipeTree,
  { columns, rows }: Pick<PipePuzzleBoard, "columns" | "rows">,
  combination: PipePuzzleLevelCombination,
): Candidate | null {
  const board = { columns, rows, pipes: tree.map(getPipeKindOfOpenings) };
  const solve = solvePipePuzzleAsHuman(board, {
    maximumTrialStepCount: combination.deepestTrialStepCount.maximum,
  });
  if (solve.status !== "solved") {
    return null;
  }
  const readingGap = measureReadingGap(
    createPipePuzzleReadingFeatures(board, solve),
    combination,
  );
  const blindSolveGap =
    readingGap === 0 &&
    combination.blindSolveChance.maximum !== Number.POSITIVE_INFINITY
      ? measureRangeGap(
          measureBlindSolveChance(board, solve.answer),
          combination.blindSolveChance,
        )
      : 0;
  return { tree, board, trace: solve, readingGap, blindSolveGap };
}

function isAsClose(candidate: Candidate, current: Candidate): boolean {
  return (
    candidate.readingGap < current.readingGap ||
    (candidate.readingGap === current.readingGap &&
      candidate.blindSolveGap <= current.blindSolveGap)
  );
}

/** 盤を回しても裏返しても、外せる向きを1つずつ外しても、同じレベルの読みで解けるか。 */
export function isPipePuzzleReadingStable(
  board: PipePuzzleBoard,
  combination: PipePuzzleLevelCombination,
): boolean {
  function isWithinLevel(
    variant: PipePuzzleBoard,
    exclusionOrder: PipePuzzleExclusionOrder,
  ): boolean {
    const solve = solvePipePuzzleAsHuman(variant, {
      maximumTrialStepCount: combination.deepestTrialStepCount.maximum,
      exclusionOrder,
    });
    if (solve.status !== "solved") {
      return false;
    }
    const features = createPipePuzzleReadingFeatures(variant, solve);
    return (
      Object.entries(features) as [keyof PipePuzzleReadingFeatures, number][]
    ).every(([key, value]) => isInNumericRange(value, combination[key]));
  }
  return (
    boardOrientations
      .slice(1)
      .every((orientation) =>
        isWithinLevel(orientPipePuzzleBoard(board, orientation), "together"),
      ) &&
    isWithinLevel(board, "first") &&
    isWithinLevel(board, "last")
  );
}

function rewireRepeatedly(
  tree: PipeTree,
  size: Pick<PipePuzzleBoard, "columns" | "rows">,
  random: ProblemRandom,
): PipeTree {
  const grid = getPipePuzzleReadingGrid(size);
  let rewired = tree;
  const rewireCount = pickProblemValue(rewireCounts, random);
  for (let count = 0; count < rewireCount; count += 1) {
    rewired = rewirePipeTree(grid, rewired, random);
  }
  return rewired;
}

/**
 * 乱数の木から始め、つなぎ目を作り変えて、狙ったレベルに近づくか同じ近さの盤だけを残していく。
 * 無作為に作るだけでは、仮に向ける読みの要る盤がほとんどできないため。
 */
export function generatePipePuzzleProblem(
  identity: PipePuzzleProblemIdentity,
): PipePuzzleGenerationResult {
  const { generatorVersion, seed, conditions } = identity;
  if (generatorVersion !== PIPE_PUZZLE_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported Pipe Puzzle generator version: ${generatorVersion}`,
    );
  }
  const { difficulty, columns, rows } = conditions;
  const combination = pipePuzzleLevelCombinations[difficulty];
  const random = createProblemSeededRandom(
    `pipe-puzzle:${difficulty}:${columns}x${rows}:${seed}`,
  );
  const grid = getPipePuzzleReadingGrid(conditions);
  const candidateLimit = CANDIDATES_PER_CELL * grid.cellCount;
  let candidateCount = 0;
  let current: Candidate | null = null;
  while (current === null) {
    const tree = growPipeTree(
      grid,
      pickProblemValue(newestRatios, random),
      random,
    );
    current = evaluateTree(tree, conditions, combination);
    candidateCount += 1;
  }
  while (true) {
    const { board, trace, readingGap, blindSolveGap }: Candidate = current;
    if (
      readingGap === 0 &&
      blindSolveGap === 0 &&
      isPipePuzzleReadingStable(board, combination)
    ) {
      const initialTurns = createPipePuzzleInitialTurns(board, identity);
      return {
        status: "generated",
        candidateCount,
        problem: { board, initialTurns },
        identity,
        workload: createPipePuzzleSolveWorkload(board, initialTurns, trace),
        trace,
      };
    }
    if (candidateCount >= candidateLimit) {
      return { status: "rejected", reason: "candidate-limit", candidateCount };
    }
    const candidate = evaluateTree(
      rewireRepeatedly(current.tree, conditions, random),
      conditions,
      combination,
    );
    candidateCount += 1;
    if (candidate !== null && isAsClose(candidate, current)) {
      current = candidate;
    }
  }
}
