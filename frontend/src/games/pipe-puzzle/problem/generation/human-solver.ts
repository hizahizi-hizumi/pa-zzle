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
 * - `trials`: 仮に向けて外した回ごとの、行き場の無い所の見つけやすさ。
 * - `stepCount`: 向きが決まった段の数。同時に決まるものは1段。
 */
export type PipePuzzleReadingTrace = {
  answer: readonly OpeningMask[];
  edgePipeCount: number;
  neighborPipeCount: number;
  shapePipeCount: number;
  shapeReadingCount: number;
  trials: readonly PipePuzzleTrialConflict[];
  stepCount: number;
};

export type PipePuzzleHumanSolve =
  | ({ status: "solved" } & PipePuzzleReadingTrace)
  | { status: "stuck" }
  | { status: "contradiction" };

/** 同じ見つけやすさで外せる向きを、一度に全部外すか、左上か右下から1つずつ外すか。 */
export type PipePuzzleExclusionOrder = "together" | "first" | "last";

type PipePuzzleHumanSolveOptions = {
  /** 仮に向けた先を何段まで追うか。 */
  maximumTrialStepCount?: number;
  exclusionOrder?: PipePuzzleExclusionOrder;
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

/** 残ったパイプの全部の向きを仮に試し、いちばん早く、その中でいちばん少ない本数で外せる向きを集める。 */
function findEasiestExclusions(
  state: PipePuzzleReadingState,
  maximumStepCount: number,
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
      if (
        best === undefined ||
        conflict.stepCount < best.stepCount ||
        conflict.pipeCount < best.pipeCount
      ) {
        easiest = [];
        stepLimit = conflict.stepCount;
      } else if (conflict.pipeCount > best.pipeCount) {
        continue;
      }
      easiest.push({ cell, openings, conflict });
    }
  }
  return easiest;
}

function pickExclusions(
  exclusions: readonly Exclusion[],
  order: PipePuzzleExclusionOrder,
): readonly Exclusion[] {
  switch (order) {
    case "together":
      return exclusions;
    case "first":
      return exclusions.slice(0, 1);
    case "last":
      return exclusions.slice(-1);
  }
}

/** 端と隣 → 輪と閉じたまとまり → 仮に向ける、の順に、浅い読みで進めなくなったときだけ次の読みを使って解く。 */
export function solvePipePuzzleAsHuman(
  board: PipePuzzleBoard,
  {
    maximumTrialStepCount = DEFAULT_MAXIMUM_TRIAL_STEP_COUNT,
    exclusionOrder = "together",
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
  const firstShapeReadingCount = readWithoutTrial(state, progress);
  if (firstShapeReadingCount === null) {
    return { status: "contradiction" };
  }
  const shapePipeCount = progress.settledCount - neighborPipeCount;
  let shapeReadingCount = firstShapeReadingCount;
  const trials: PipePuzzleTrialConflict[] = [];
  while (!state.isSolved()) {
    const exclusions = pickExclusions(
      findEasiestExclusions(state, maximumTrialStepCount),
      exclusionOrder,
    );
    if (exclusions.length === 0) {
      return { status: "stuck" };
    }
    trials.push(exclusions[0]!.conflict);
    for (const { cell, openings } of exclusions) {
      orientations[cell] = orientations[cell]! & ~(1 << openings);
    }
    const cells = [...new Set(exclusions.map(({ cell }) => cell))];
    recordSettledPipes(
      progress,
      cells.filter((cell) => isSettled(orientations[cell]!)).length,
    );
    if (!readEdgesAndNeighbors(state, progress, cells)) {
      return { status: "contradiction" };
    }
    const count = readWithoutTrial(state, progress);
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
