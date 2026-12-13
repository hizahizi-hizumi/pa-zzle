import { countHitofudePuzzleHoleLayoutViolations } from "@/games/hitofude-puzzle/problem/generation/hole-layout";
import {
  measureHitofudePuzzleLookaheadLoad,
  traceHitofudePuzzleHumanSolve,
} from "@/games/hitofude-puzzle/problem/generation/human-solver";
import { createRandomSelfAvoidingWalk } from "@/games/hitofude-puzzle/problem/generation/self-avoiding-walk";
import { countHitofudePuzzleSolutions } from "@/games/hitofude-puzzle/problem/generation/solver";
import { listHitofudePuzzleBoardOrientations } from "@/games/hitofude-puzzle/problem/generation/symmetry";
import type { HitofudePuzzleBoardSize } from "@/games/hitofude-puzzle/problem/problem";
import {
  type HitofudePuzzleBoard,
  listHitofudePuzzleCells,
  listHitofudePuzzleGridNeighbors,
} from "@/games/hitofude-puzzle/puzzle/board";
import { areHitofudePuzzleOpenCellsConnected } from "@/games/hitofude-puzzle/puzzle/rules";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

export type HitofudePuzzleUniqueHoleBoard = {
  board: HitofudePuzzleBoard;
  solution: readonly number[];
};

const INITIAL_HOLE_RATIO = 0.15;

const ANNEALING_ITERATIONS = {
  5: 1_000,
  6: 1_500,
  7: 2_000,
  8: 3_000,
} as const satisfies Record<HitofudePuzzleBoardSize, number>;

const START_TEMPERATURE = 2;
const END_TEMPERATURE = 0.05;

const SOLUTION_COUNT_CAP = 32;

const LAYOUT_VIOLATION_WEIGHT = 1.5;

const HARDENING_WALK_ITERATIONS = 20_000;

const HARDENING_SCORE_WEIGHT = 1;
const HARDENING_TEMPERATURE = 0.3;

const HARDNESS_ESTIMATE_WORK_LIMIT = 50_000;

const LONGEST_REFUTATION_SCORE_CAP = 20;
const LONGEST_REFUTATION_SCORE_SCALE = 40;

type SolutionEstimate = {
  solutionCount: number;
  isUnique: boolean;
  firstSolution: readonly number[] | undefined;
};

function estimateSolutions(board: HitofudePuzzleBoard): SolutionEstimate {
  const search = countHitofudePuzzleSolutions(board, {
    solutionLimit: SOLUTION_COUNT_CAP,
  });
  const searchLimitReached = search.status === "search-limit-reached";
  const solutionCount = searchLimitReached
    ? Math.max(SOLUTION_COUNT_CAP, search.solutionCount)
    : search.solutionCount;
  return {
    solutionCount,
    isUnique: solutionCount === 1 && !searchLimitReached,
    firstSolution: search.firstSolutions[0],
  };
}

function measureEnergy(solutionCount: number, layoutViolations: number) {
  return (
    Math.log2(Math.max(1, solutionCount)) +
    LAYOUT_VIOLATION_WEIGHT * layoutViolations
  );
}

function accepts(
  energy: number,
  candidateEnergy: number,
  temperature: number,
  random: ProblemRandom,
): boolean {
  return (
    candidateEnergy <= energy ||
    random() < Math.exp((energy - candidateEnergy) / temperature)
  );
}

const ADD_HOLE_UNTIL = 0.25;
const REMOVE_HOLE_UNTIL = 0.45;
const MOVE_HOLE_UNTIL = 0.85;
const MOVE_HOLE_TO_NEIGHBOR_RATIO = 0.7;
const MOVE_START_TO_NEIGHBOR_RATIO = 0.6;

function moveHoles(
  board: HitofudePuzzleBoard,
  random: ProblemRandom,
): HitofudePuzzleBoard | null {
  const { size } = board;
  const holes = new Set(board.holes);
  let { start } = board;
  const otherOpenCells = listHitofudePuzzleCells(size).filter(
    (cell) => !holes.has(cell) && cell !== start,
  );
  const choice = random();
  if (choice < ADD_HOLE_UNTIL) {
    if (otherOpenCells.length === 0) {
      return null;
    }
    holes.add(pickProblemValue(otherOpenCells, random));
  } else if (choice < REMOVE_HOLE_UNTIL) {
    if (board.holes.length === 0) {
      return null;
    }
    holes.delete(pickProblemValue(board.holes, random));
  } else if (choice < MOVE_HOLE_UNTIL) {
    if (board.holes.length === 0) {
      return null;
    }
    const hole = pickProblemValue(board.holes, random);
    const destinations = (
      random() < MOVE_HOLE_TO_NEIGHBOR_RATIO
        ? listHitofudePuzzleGridNeighbors(size, hole)
        : otherOpenCells
    ).filter((cell) => !holes.has(cell) && cell !== start);
    if (destinations.length === 0) {
      return null;
    }
    holes.delete(hole);
    holes.add(pickProblemValue(destinations, random));
  } else {
    const destinations = (
      random() < MOVE_START_TO_NEIGHBOR_RATIO
        ? listHitofudePuzzleGridNeighbors(size, start)
        : otherOpenCells
    ).filter((cell) => !holes.has(cell));
    if (destinations.length === 0) {
      return null;
    }
    start = pickProblemValue(destinations, random);
  }
  const moved = {
    size,
    holes: [...holes].sort((left, right) => left - right),
    start,
  };
  return areHitofudePuzzleOpenCellsConnected(moved) ? moved : null;
}

function createInitialBoard(
  size: HitofudePuzzleBoardSize,
  random: ProblemRandom,
): HitofudePuzzleBoard {
  const cellCount = size * size;
  const path = createRandomSelfAvoidingWalk(
    size,
    Math.round(cellCount * (1 - INITIAL_HOLE_RATIO)),
    random,
  );
  const pathCells = new Set(path);
  return {
    size,
    holes: listHitofudePuzzleCells(size).filter((cell) => !pathCells.has(cell)),
    start: path[0]!,
  };
}

function annealHitofudePuzzleHoles(
  size: HitofudePuzzleBoardSize,
  random: ProblemRandom,
): HitofudePuzzleUniqueHoleBoard | null {
  const iterations = ANNEALING_ITERATIONS[size];
  let board = createInitialBoard(size, random);
  let estimate = estimateSolutions(board);
  let layoutViolations = countHitofudePuzzleHoleLayoutViolations(board);
  let energy = measureEnergy(estimate.solutionCount, layoutViolations);
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    if (estimate.isUnique && layoutViolations === 0) {
      return { board, solution: estimate.firstSolution! };
    }
    const temperature =
      START_TEMPERATURE *
      (END_TEMPERATURE / START_TEMPERATURE) ** (iteration / iterations);
    const candidate = moveHoles(board, random);
    if (candidate === null) {
      continue;
    }
    const candidateViolations =
      countHitofudePuzzleHoleLayoutViolations(candidate);
    const candidateEstimate = estimateSolutions(candidate);
    if (candidateEstimate.solutionCount === 0) {
      continue;
    }
    const candidateEnergy = measureEnergy(
      candidateEstimate.solutionCount,
      candidateViolations,
    );
    if (accepts(energy, candidateEnergy, temperature, random)) {
      board = candidate;
      estimate = candidateEstimate;
      layoutViolations = candidateViolations;
      energy = candidateEnergy;
    }
  }
  return null;
}

function estimateHitofudePuzzleHardness(
  board: HitofudePuzzleBoard,
): number | null {
  let easiest: number | null = null;
  for (const orientation of listHitofudePuzzleBoardOrientations(board)) {
    const trace = traceHitofudePuzzleHumanSolve(orientation.board, {
      workLimit: HARDNESS_ESTIMATE_WORK_LIMIT,
    });
    if (trace.status !== "solved" || trace.deepAssumptionCount > 0) {
      continue;
    }
    const longestRefutationLength = Math.max(0, ...trace.refutationLengths);
    const hardness =
      measureHitofudePuzzleLookaheadLoad(
        trace.assumptionCount,
        longestRefutationLength,
      ) +
      Math.min(longestRefutationLength, LONGEST_REFUTATION_SCORE_CAP) /
        LONGEST_REFUTATION_SCORE_SCALE;
    easiest = easiest === null ? hardness : Math.min(easiest, hardness);
    if (easiest === 0) {
      break;
    }
  }
  return easiest;
}

function createBoardKey({ holes, start }: HitofudePuzzleBoard): string {
  return `${holes.join(",")}/${start}`;
}

function walkHitofudePuzzleHolesTowardHardness(
  origin: HitofudePuzzleUniqueHoleBoard,
  targetLookaheadLoad: number,
  random: ProblemRandom,
): HitofudePuzzleUniqueHoleBoard {
  const originHardness = estimateHitofudePuzzleHardness(origin.board);
  let hardest = origin;
  let hardestHardness = originHardness ?? Number.NEGATIVE_INFINITY;
  let board = origin.board;
  let energy = -HARDENING_SCORE_WEIGHT * Math.max(0, originHardness ?? 0);
  const hardnessByBoard = new Map<string, number | null>();
  for (
    let iteration = 0;
    iteration < HARDENING_WALK_ITERATIONS &&
    hardestHardness < targetLookaheadLoad;
    iteration += 1
  ) {
    const candidate = moveHoles(board, random);
    if (candidate === null) {
      continue;
    }
    const layoutViolations = countHitofudePuzzleHoleLayoutViolations(candidate);
    const estimate = estimateSolutions(candidate);
    if (estimate.solutionCount === 0) {
      continue;
    }
    let candidateEnergy: number;
    if (estimate.isUnique && layoutViolations === 0) {
      const key = createBoardKey(candidate);
      const hardness = hardnessByBoard.has(key)
        ? hardnessByBoard.get(key)!
        : estimateHitofudePuzzleHardness(candidate);
      hardnessByBoard.set(key, hardness);
      if (hardness === null) {
        continue;
      }
      candidateEnergy = -HARDENING_SCORE_WEIGHT * hardness;
      if (hardness > hardestHardness) {
        hardest = { board: candidate, solution: estimate.firstSolution! };
        hardestHardness = hardness;
      }
    } else {
      candidateEnergy = measureEnergy(estimate.solutionCount, layoutViolations);
    }
    if (accepts(energy, candidateEnergy, HARDENING_TEMPERATURE, random)) {
      board = candidate;
      energy = candidateEnergy;
    }
  }
  return hardest;
}

export function createHitofudePuzzleHoleBoard(
  size: HitofudePuzzleBoardSize,
  targetLookaheadLoad: number,
  random: ProblemRandom,
): HitofudePuzzleUniqueHoleBoard | null {
  const annealed = annealHitofudePuzzleHoles(size, random);
  if (annealed === null || targetLookaheadLoad === 0) {
    return annealed;
  }
  return walkHitofudePuzzleHolesTowardHardness(
    annealed,
    targetLookaheadLoad,
    random,
  );
}

export const _private = {
  moveHoles,
  annealHitofudePuzzleHoles,
  estimateHitofudePuzzleHardness,
  walkHitofudePuzzleHolesTowardHardness,
};
