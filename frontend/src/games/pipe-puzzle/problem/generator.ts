import type { NumericRange } from "@/games/difficulty";
import {
  type PipePuzzleDifficulty,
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
  type PipePuzzleHumanSolve,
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

/**
 * - `candidateCount`: 問題になるか打ち切るまでに読んだ盤の数。
 * - `unstableCounts`: 狙いに届いたのに、別の読み方ではレベルが変わるので採らなかった盤の数。読み方ごとに数える。
 */
export type PipePuzzleGenerationResult = {
  candidateCount: number;
  unstableCounts: Record<PipePuzzleReadingVariant, number>;
} & (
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

function atLeast(minimum: number): NumericRange {
  return { minimum, maximum: Number.POSITIVE_INFINITY };
}

const fourStepsAhead = {
  deepestTrialStepCount: { minimum: 4, maximum: 4 },
} as const satisfies Partial<PipePuzzleLevelCombination>;

/**
 * 木ごとに、レベルの範囲の中で狙う所を1つ選ぶ。
 * 範囲に入ったところで止めると、作りやすい端の問題ばかりになるので、奥も狙う。
 */
const generationTargets: Record<
  PipePuzzleDifficulty,
  readonly Partial<PipePuzzleLevelCombination>[]
> = {
  "1": [{}],
  "2": [
    {},
    { shapeReadingCount: atLeast(3) },
    { shapeReadingCount: atLeast(4) },
  ],
  "3": [
    {},
    { trialCount: { minimum: 3, maximum: 4 } },
    { trialCount: { minimum: 4, maximum: 4 } },
    { trialPipeRatio: atLeast(0.35) },
  ],
  "4": [
    {},
    { trialCount: { minimum: 5, maximum: 9 } },
    { trialPipeRatio: atLeast(0.5) },
  ],
  "5": [
    {},
    // 4段先は届かずに打ち切る木が多いので、ほかの狙いの2倍の木で狙う。
    fourStepsAhead,
    fourStepsAhead,
    { trialPipeRatio: atLeast(0.6) },
    { trialPipeRatio: atLeast(0.7) },
    { trialCount: { minimum: 7, maximum: 14 } },
  ],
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

/**
 * レベルを読み直して確かめる、別の読み方。
 * - `orientation`: 盤を回すか裏返す。
 * - `one-by-one`: 同じ見つけやすさで外せる向きを、左上か右下から1つずつ外す。
 * - `fewest-pipes`: 理由に要る本数が少ない順に探す。
 * - `counting`: 狭い所の口の数も数える。
 */
export const pipePuzzleReadingVariants = [
  "orientation",
  "one-by-one",
  "fewest-pipes",
  "counting",
] as const;

export type PipePuzzleReadingVariant =
  (typeof pipePuzzleReadingVariants)[number];

function listVariantSolves(
  board: PipePuzzleBoard,
  answer: PipePuzzleReadingTrace["answer"],
  maximumTrialStepCount: number,
): Record<PipePuzzleReadingVariant, readonly (() => PipePuzzleHumanSolve)[]> {
  return {
    orientation: boardOrientations.slice(1).map(
      (orientation) => () =>
        solvePipePuzzleAsHuman(orientPipePuzzleBoard(board, orientation), {
          maximumTrialStepCount,
        }),
    ),
    "one-by-one": (["first", "last"] as const).map(
      (exclusionOrder) => () =>
        solvePipePuzzleAsHuman(board, {
          maximumTrialStepCount,
          exclusionOrder,
        }),
    ),
    // 本数が少なくても段数の多いものが見つかりうるので、レベルの上限より先まで追う。
    "fewest-pipes": (["fewest-pipes", "fewest-pipes-slowest"] as const).map(
      (exclusionOrder) => () =>
        solvePipePuzzleAsHuman(board, { exclusionOrder }),
    ),
    counting: [
      () =>
        solvePipePuzzleAsHuman(board, {
          maximumTrialStepCount,
          countingAnswer: answer,
        }),
    ],
  };
}

/** そのレベルの基準から外れる読み方を返す。1つも無い問題だけを、問題集に採る。 */
export function findLevelChangingVariants(
  board: PipePuzzleBoard,
  answer: PipePuzzleReadingTrace["answer"],
  combination: PipePuzzleLevelCombination,
): PipePuzzleReadingVariant[] {
  const solves = listVariantSolves(
    board,
    answer,
    combination.deepestTrialStepCount.maximum,
  );
  return pipePuzzleReadingVariants.filter((variant) =>
    solves[variant].some((solveVariant) => {
      const solve = solveVariant();
      return (
        solve.status !== "solved" ||
        measureReadingGap(
          createPipePuzzleReadingFeatures(board, solve),
          combination,
        ) > 0
      );
    }),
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
  const combination: PipePuzzleLevelCombination =
    pipePuzzleLevelCombinations[difficulty];
  const random = createProblemSeededRandom(
    `pipe-puzzle:${difficulty}:${columns}x${rows}:${seed}`,
  );
  const target: PipePuzzleLevelCombination = {
    ...combination,
    ...pickProblemValue(generationTargets[difficulty], random),
  };
  const grid = getPipePuzzleReadingGrid(conditions);
  const candidateLimit = CANDIDATES_PER_CELL * grid.cellCount;
  const unstableCounts: Record<PipePuzzleReadingVariant, number> = {
    orientation: 0,
    "one-by-one": 0,
    "fewest-pipes": 0,
    counting: 0,
  };
  let candidateCount = 0;
  let current: Candidate | null = null;
  while (current === null) {
    const tree = growPipeTree(
      grid,
      pickProblemValue(newestRatios, random),
      random,
    );
    current = evaluateTree(tree, conditions, target);
    candidateCount += 1;
  }
  let checked: Candidate | null = null;
  while (true) {
    const { board, trace, readingGap, blindSolveGap }: Candidate = current;
    // 作り変えを受け入れなかったときは、確かめ終えた盤のままなので、確かめ直さない。
    if (readingGap === 0 && blindSolveGap === 0 && current !== checked) {
      checked = current;
      const variants = findLevelChangingVariants(
        board,
        trace.answer,
        combination,
      );
      if (variants.length === 0) {
        const initialTurns = createPipePuzzleInitialTurns(board, identity);
        return {
          status: "generated",
          candidateCount,
          unstableCounts,
          problem: { board, initialTurns },
          identity,
          workload: createPipePuzzleSolveWorkload(board, initialTurns, trace),
          trace,
        };
      }
      for (const variant of variants) {
        unstableCounts[variant] += 1;
      }
    }
    if (candidateCount >= candidateLimit) {
      return {
        status: "rejected",
        reason: "candidate-limit",
        candidateCount,
        unstableCounts,
      };
    }
    const candidate = evaluateTree(
      rewireRepeatedly(current.tree, conditions, random),
      conditions,
      target,
    );
    candidateCount += 1;
    if (candidate !== null && isAsClose(candidate, current)) {
      current = candidate;
    }
  }
}
