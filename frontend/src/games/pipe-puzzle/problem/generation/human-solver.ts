import { readByCounting } from "@/games/pipe-puzzle/problem/generation/border-counting";
import {
  isSettled,
  listOpeningsInSet,
  type OpeningMask,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import type { PipePuzzleReadingGrid } from "@/games/pipe-puzzle/problem/generation/reading-grid";
import {
  createPipePuzzleReadingState,
  type PipePuzzleReadingProgress,
  type PipePuzzleReadingState,
  readEdgesAndNeighbors,
  readWithoutTrial,
  recordSettledPipes,
} from "@/games/pipe-puzzle/problem/generation/reading-state";
import {
  type PipePuzzleTrialConflict,
  PipePuzzleTrialReader,
} from "@/games/pipe-puzzle/problem/generation/trial-reading";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";

/**
 * 問題を読み切るまでの道筋。
 * - `edgePipeCount`: 盤の端を見ただけで向きが決まるパイプの数。
 * - `neighborPipeCount`: 端と隣だけを見ていって決まるパイプの数。
 * - `shapePipeCount`: 輪と閉じたまとまりも見て、仮に向けずに決まるパイプの数。`neighborPipeCount` を含まない。
 * - `shapeReadingCount`: 輪か閉じたまとまりを見る必要があった回数。
 * - `trials`: 仮に向けて外した回ごとの、行き場の無い所の見つけやすさ。同時に見つかるものは、いくつ外しても1回に数える。
 *   外せる向きの数と、そのときに向きの決まっていないパイプの数も持つ。
 * - `stepCount`: 向きが決まった段の数。同時に決まるものは1段。
 */
export type PipePuzzleReadingTrace = {
  answer: readonly OpeningMask[];
  edgePipeCount: number;
  neighborPipeCount: number;
  shapePipeCount: number;
  shapeReadingCount: number;
  trials: readonly PipePuzzleTrial[];
  stepCount: number;
};

type PipePuzzleTrial = PipePuzzleTrialConflict & {
  exclusionCount: number;
  unsettledPipeCount: number;
};

export type PipePuzzleHumanSolve =
  | ({ status: "solved" } & PipePuzzleReadingTrace)
  | { status: "stuck" }
  | { status: "contradiction" };

/**
 * 仮に向けて外す向きの探し方。
 * - `fewest-steps`: いちばん早く行き場が無くなる向きを探し、その中で、理由に要る本数がいちばん少ないものを全部外す。
 * - `first`・`last`: `fewest-steps` と同じものを、左上か右下から1つずつ外す。
 * - `fewest-pipes`・`fewest-pipes-slowest`: 理由に要る本数がいちばん少ない向きを、段数によらず全部外す。
 *   どれを先に見つけるかは決まらないので、段数には、前者はいちばん早いもの、後者はいちばん遅いものを記録する。
 * - `every-fewest-steps`: いちばん早く行き場が無くなる向きを、本数によらず全部外す。
 */
export type PipePuzzleExclusionOrder =
  | "fewest-steps"
  | "first"
  | "last"
  | "fewest-pipes"
  | "fewest-pipes-slowest"
  | "every-fewest-steps";

type PipePuzzleHumanSolveOptions = {
  /** 仮に向けた先を何段まで追うか。 */
  maximumTrialStepCount?: number;
  exclusionOrder?: PipePuzzleExclusionOrder;
  /** 渡すと、仮に向ける前に、狭い所の口の数を数える読みも使う。 */
  countingAnswer?: readonly OpeningMask[];
};

/** 人の読みとして扱う、いちばん長い先読み。これより先まで追わないと決まらない問題は評価しない。 */
const DEFAULT_MAXIMUM_TRIAL_STEP_COUNT = 8;

const trialReaders = new WeakMap<
  PipePuzzleReadingGrid,
  PipePuzzleTrialReader
>();

function getTrialReader(grid: PipePuzzleReadingGrid): PipePuzzleTrialReader {
  const known = trialReaders.get(grid);
  if (known) {
    return known;
  }
  const created = new PipePuzzleTrialReader(grid);
  trialReaders.set(grid, created);
  return created;
}

type Exclusion = {
  cell: number;
  openings: OpeningMask;
  conflict: PipePuzzleTrialConflict;
};

/** 負なら `left` のほうが先に見つかる。0 なら同時に見つかる。 */
function compareConflicts(
  left: PipePuzzleTrialConflict,
  right: PipePuzzleTrialConflict,
  order: PipePuzzleExclusionOrder,
): number {
  const steps = left.stepCount - right.stepCount;
  const pipes = left.pipeCount - right.pipeCount;
  switch (order) {
    case "fewest-pipes":
    case "fewest-pipes-slowest":
      return pipes;
    case "every-fewest-steps":
      return steps;
    default:
      return steps || pipes;
  }
}

/** 残ったパイプの全部の向きを仮に試し、`order` の探し方で最初に見つかるものを集める。 */
function findEasiestExclusions(
  state: PipePuzzleReadingState,
  maximumStepCount: number,
  order: PipePuzzleExclusionOrder,
): readonly Exclusion[] {
  const reader = getTrialReader(state.grid);
  let easiest: Exclusion[] = [];
  let stepLimit = maximumStepCount;
  for (const cell of state.grid.cells) {
    const orientations = state.orientations[cell]!;
    if (isSettled(orientations)) {
      continue;
    }
    for (const openings of listOpeningsInSet(orientations)) {
      const conflict = reader.findConflict(state, cell, openings, stepLimit);
      if (conflict === null) {
        continue;
      }
      const best = easiest[0]?.conflict;
      const comparison = best ? compareConflicts(conflict, best, order) : -1;
      if (comparison > 0) {
        continue;
      }
      if (comparison < 0) {
        easiest = [];
        // 本数の少ない順に探すときは、もっと遅くても本数の少ないものがありうるので、先まで追う。
        stepLimit =
          order === "fewest-pipes" || order === "fewest-pipes-slowest"
            ? maximumStepCount
            : conflict.stepCount;
      }
      easiest.push({ cell, openings, conflict });
    }
  }
  switch (order) {
    case "first":
      return easiest.slice(0, 1);
    case "last":
      return easiest.slice(-1);
    default:
      return easiest;
  }
}

/** 一度に外した向きの見つけやすさを、1回分にまとめる。 */
function summarizeConflicts(
  exclusions: readonly Exclusion[],
  order: PipePuzzleExclusionOrder,
): PipePuzzleTrialConflict {
  const stepCounts = exclusions.map(({ conflict }) => conflict.stepCount);
  return {
    stepCount:
      order === "fewest-pipes-slowest"
        ? Math.max(...stepCounts)
        : Math.min(...stepCounts),
    pipeCount: Math.min(
      ...exclusions.map(({ conflict }) => conflict.pipeCount),
    ),
  };
}

/** 仮に向けずに決まる所が無くなるまで決める。返す値は `readWithoutTrial` と同じ。 */
function readUntilTrial(
  state: PipePuzzleReadingState,
  progress: PipePuzzleReadingProgress,
  countingAnswer: readonly OpeningMask[] | undefined,
  startCells?: readonly number[],
): number | null {
  let shapeReadingCount = 0;
  let cells = startCells;
  while (true) {
    const count = readWithoutTrial(state, progress, cells);
    if (count === null) {
      return null;
    }
    shapeReadingCount += count;
    cells =
      countingAnswer === undefined
        ? []
        : readByCounting(state, progress, countingAnswer);
    if (cells.length === 0) {
      return shapeReadingCount;
    }
  }
}

/** 端と隣 → 輪と閉じたまとまり → 仮に向ける、の順に、浅い読みで進めなくなったときだけ次の読みを使って解く。 */
export function solvePipePuzzleAsHuman(
  board: PipePuzzleBoard,
  {
    maximumTrialStepCount = DEFAULT_MAXIMUM_TRIAL_STEP_COUNT,
    exclusionOrder = "fewest-steps",
    countingAnswer,
  }: PipePuzzleHumanSolveOptions = {},
): PipePuzzleHumanSolve {
  const state = createPipePuzzleReadingState(board);
  const { orientations, grid } = state;
  const progress: PipePuzzleReadingProgress = { stepCount: 0, settledCount: 0 };
  const edgePipeCount = grid.cells.filter((cell) =>
    isSettled(state.filterOrientations(cell)),
  ).length;
  if (!readEdgesAndNeighbors(state, progress)) {
    return { status: "contradiction" };
  }
  const neighborPipeCount = progress.settledCount;
  const firstShapeReadingCount = readUntilTrial(
    state,
    progress,
    countingAnswer,
  );
  if (firstShapeReadingCount === null) {
    return { status: "contradiction" };
  }
  const shapePipeCount = progress.settledCount - neighborPipeCount;
  let shapeReadingCount = firstShapeReadingCount;
  const trials: PipePuzzleTrial[] = [];
  while (!state.isSolved()) {
    const exclusions = findEasiestExclusions(
      state,
      maximumTrialStepCount,
      exclusionOrder,
    );
    if (exclusions.length === 0) {
      return { status: "stuck" };
    }
    trials.push({
      ...summarizeConflicts(exclusions, exclusionOrder),
      exclusionCount: exclusions.length,
      unsettledPipeCount: orientations.filter((set) => !isSettled(set)).length,
    });
    for (const { cell, openings } of exclusions) {
      orientations[cell] = orientations[cell]! & ~(1 << openings);
    }
    const cells = [...new Set(exclusions.map(({ cell }) => cell))];
    recordSettledPipes(
      progress,
      cells.filter((cell) => isSettled(orientations[cell]!)).length,
    );
    const count = readUntilTrial(state, progress, countingAnswer, cells);
    if (count === null) {
      return { status: "contradiction" };
    }
    shapeReadingCount += count;
  }
  return {
    status: "solved",
    answer: grid.cells.map(
      (cell) => listOpeningsInSet(orientations[cell]!)[0]!,
    ),
    edgePipeCount,
    neighborPipeCount,
    shapePipeCount,
    shapeReadingCount,
    trials,
    stepCount: progress.stepCount,
  };
}
