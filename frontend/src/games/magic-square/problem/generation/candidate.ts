import {
  classifyMagicSquareReading,
  MAGIC_SQUARE_SWEEP_LIMIT,
  type MagicSquareDifficulty,
} from "@/games/magic-square/difficulty";
import {
  type MagicSquareReadingFeatures,
  measureMagicSquareReading,
  summarizeMagicSquareReading,
} from "@/games/magic-square/problem/difficulty-analysis";
import {
  createRandomMagicSquare,
  pickMagicSquare4,
} from "@/games/magic-square/problem/generation/answers";
import { readMagicSquare } from "@/games/magic-square/problem/generation/read-model";
import { findMagicSquareReading } from "@/games/magic-square/problem/generation/reading-parts";
import type { MagicSquareGrid } from "@/games/magic-square/problem/generation/solver";
import type { MagicSquareBoardSize } from "@/games/magic-square/problem/problem";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

export type MagicSquareCandidateConditions = {
  size: MagicSquareBoardSize;
  maxTier: number;
  finish:
    | { kind: "add-back"; count: number }
    | { kind: "polish"; target: Extract<MagicSquareDifficulty, "4" | "5"> };
};

function formatFinish(
  finish: MagicSquareCandidateConditions["finish"],
): string {
  return finish.kind === "polish"
    ? `polish${finish.target}`
    : `add${finish.count}`;
}

export function formatMagicSquareCandidateConditions({
  size,
  maxTier,
  finish,
}: MagicSquareCandidateConditions): string {
  return `${size}-T${maxTier}-${formatFinish(finish)}`;
}

export function formatMagicSquareCandidateId(
  conditions: MagicSquareCandidateConditions,
  index: number,
): string {
  return `ms${formatMagicSquareCandidateConditions(conditions)}-${index}`;
}

export function createMagicSquareCandidateRandom(
  conditions: MagicSquareCandidateConditions,
  index: number,
): ProblemRandom {
  return createProblemSeededRandom(
    formatMagicSquareCandidateId(conditions, index),
  );
}

export type MagicSquareGivensReduction = {
  givens: number[];
  keptCells: number[];
  readCount: number;
};

export function reduceMagicSquareGivens(
  size: number,
  solution: MagicSquareGrid,
  cellOrder: readonly number[],
  maxTier: number,
): MagicSquareGivensReduction {
  const givens = [...solution];
  const keptCells: number[] = [];
  let readCount = 0;
  for (const cell of cellOrder) {
    const value = givens[cell]!;
    givens[cell] = 0;
    readCount += 1;
    if (readMagicSquare(size, givens, { maxTier }).status !== "solved") {
      givens[cell] = value;
      keptCells.push(cell);
    }
  }
  return { givens, keptCells, readCount };
}

const POLISH_ITERATION_COUNT = 200;
const POLISH_SWAP_RATIO = 0.7;
const POLISH_SWAP_OR_REMOVE_RATIO = 0.9;
const POLISH_DISAGREEMENT_PENALTY = 15;
const POLISH_REJECTED_SCORE = -1e9;

/**
 * 磨くときに一致を確かめる読み方。分類の一致で外れやすい問題を作りにくくするための目安で、分類そのものは部品の1〜3つの
 * 組み合わせの全部で確かめる。
 */
const polishCheckReadingIds = [
  "strong+jointk2_s2",
  "memo4+chain_late",
  "strong+mrange1",
  "lock_eph+weak",
  "memo4+diag_nochain",
  "lock_eph+memo4",
  "tchain_none",
] as const;

function isPolishable(features: MagicSquareReadingFeatures): boolean {
  return (
    features.status === "solved" &&
    features.stuckSweepsMax <= MAGIC_SQUARE_SWEEP_LIMIT &&
    features.tierMax < 4
  );
}

export function scoreMagicSquarePolishForLevel5(
  features: MagicSquareReadingFeatures,
): number {
  if (!isPolishable(features)) {
    return POLISH_REJECTED_SCORE;
  }
  const firstTier3 = features.firstTier >= 3 ? 1 : 0;
  const lead =
    features.entryCellCount === 0
      ? 6 * firstTier3 + 6 * Math.min(features.firstSweeps, 2) * firstTier3
      : 0;
  return (
    lead +
    4 * Math.min(features.stuckSweepsMax, 3) -
    3 * Math.max(features.stuckSweepsMax - 3, 0) +
    3 * Math.min(features.tier3PlaceCount, 2) +
    2 * Math.min(features.reworkedPlaceCount, 3) +
    Math.min(features.stuckPlaceCount, 6) -
    8 * Math.min(features.entryCellCount, 3)
  );
}

export function scoreMagicSquarePolishForLevel4(
  features: MagicSquareReadingFeatures,
): number {
  if (!isPolishable(features)) {
    return POLISH_REJECTED_SCORE;
  }
  const lightFirst = features.firstTier === 2 && features.firstSweeps === 1;
  const heavyFirst =
    features.firstTier >= 3 ||
    (features.firstTier === 2 && features.firstSweeps >= 2);
  return (
    (features.entryCellCount === 0 ? 10 : 0) +
    (lightFirst ? 10 : 0) -
    (heavyFirst ? 10 : 0) +
    5 * Math.min(features.tier3PlaceCount, 2) +
    (features.tier2SweepsMax >= 4 ? 4 : 0) +
    2 * Math.min(features.reworkedPlaceCount, 3) +
    Math.min(features.stuckPlaceCount, 6) -
    3 * Math.max(features.stuckSweepsMax - 3, 0) -
    8 * Math.min(features.entryCellCount, 3)
  );
}

function evaluatePolish(
  size: number,
  givens: MagicSquareGrid,
  features: MagicSquareReadingFeatures,
  target: Extract<MagicSquareDifficulty, "4" | "5">,
): { score: number; readCount: number } {
  const score =
    target === "4"
      ? scoreMagicSquarePolishForLevel4(features)
      : scoreMagicSquarePolishForLevel5(features);
  if (score === POLISH_REJECTED_SCORE) {
    return { score, readCount: 0 };
  }
  const { level } = classifyMagicSquareReading(
    measureMagicSquareReading(size, givens),
    MAGIC_SQUARE_SWEEP_LIMIT,
  );
  const disagreements = polishCheckReadingIds.filter((id) => {
    const reading = findMagicSquareReading(id);
    if (reading === null) {
      throw new Error(`Unknown magic square reading: ${id}`);
    }
    return (
      classifyMagicSquareReading(
        measureMagicSquareReading(size, givens, reading.options),
        null,
      ).level !== level
    );
  }).length;
  return {
    score: score - POLISH_DISAGREEMENT_PENALTY * disagreements,
    readCount: 1 + polishCheckReadingIds.length,
  };
}

export function polishMagicSquareGivens(
  size: number,
  solution: MagicSquareGrid,
  givens: MagicSquareGrid,
  random: ProblemRandom,
  {
    maxTier,
    target,
  }: { maxTier: number; target: Extract<MagicSquareDifficulty, "4" | "5"> },
): { givens: number[]; readCount: number } {
  let current = [...givens];
  const initial = evaluatePolish(
    size,
    current,
    measureMagicSquareReading(size, current, { maxTier }),
    target,
  );
  let currentScore = initial.score;
  let readCount = 1 + initial.readCount;
  for (let iteration = 0; iteration < POLISH_ITERATION_COUNT; iteration += 1) {
    const givenCells: number[] = [];
    const emptyCells: number[] = [];
    current.forEach((value, cell) => {
      (value ? givenCells : emptyCells).push(cell);
    });
    const next = [...current];
    const choice = random();
    if (
      choice < POLISH_SWAP_RATIO &&
      givenCells.length > 0 &&
      emptyCells.length > 0
    ) {
      next[pickProblemValue(givenCells, random)] = 0;
      const cell = pickProblemValue(emptyCells, random);
      next[cell] = solution[cell]!;
    } else if (choice < POLISH_SWAP_OR_REMOVE_RATIO && givenCells.length > 0) {
      next[pickProblemValue(givenCells, random)] = 0;
    } else if (emptyCells.length > 0) {
      const cell = pickProblemValue(emptyCells, random);
      next[cell] = solution[cell]!;
    }
    const result = readMagicSquare(size, next, { maxTier });
    readCount += 1;
    if (result.status !== "solved") {
      continue;
    }
    const evaluation = evaluatePolish(
      size,
      next,
      summarizeMagicSquareReading(result),
      target,
    );
    readCount += evaluation.readCount;
    if (evaluation.score >= currentScore) {
      current = next;
      currentScore = evaluation.score;
    }
  }
  return { givens: current, readCount };
}

export type MagicSquareCandidate = {
  solution: MagicSquareGrid;
  givens: number[];
  readCount: number;
};

export function generateMagicSquareCandidate(
  { size, maxTier, finish }: MagicSquareCandidateConditions,
  random: ProblemRandom,
): MagicSquareCandidate {
  const solution =
    size === 4
      ? pickMagicSquare4(random)
      : createRandomMagicSquare(size, random).square;
  const cellOrder = shuffleProblemValues(
    Array.from({ length: size * size }, (_, cell) => cell),
    random,
  );
  const reduction = reduceMagicSquareGivens(size, solution, cellOrder, maxTier);
  if (finish.kind === "polish") {
    const polished = polishMagicSquareGivens(
      size,
      solution,
      reduction.givens,
      random,
      { maxTier, target: finish.target },
    );
    return {
      solution,
      givens: polished.givens,
      readCount: reduction.readCount + polished.readCount,
    };
  }
  const givens = [...reduction.givens];
  const emptyCells = givens.flatMap((value, cell) => (value ? [] : [cell]));
  for (const cell of shuffleProblemValues(emptyCells, random).slice(
    0,
    finish.count,
  )) {
    givens[cell] = solution[cell]!;
  }
  return { solution, givens, readCount: reduction.readCount };
}
