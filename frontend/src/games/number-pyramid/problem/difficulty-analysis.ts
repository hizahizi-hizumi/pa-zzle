import {
  type NumberPyramidReading,
  type NumberPyramidReadingKind,
  type NumberPyramidReadingLimits,
  type NumberPyramidReadingScope,
  type NumberPyramidReadingStep,
  numberPyramidReadingScopes,
  readNumberPyramid,
} from "@/games/number-pyramid/problem/generation/read-model";
import type { NumberPyramidSolveWorkload } from "@/games/number-pyramid/problem/problem";
import {
  listNumberPyramidSums,
  type NumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";

/** レベルを決める読みの上限。並べるのは1回に12通りまで、絞り直しは1回の読みで4回まで。 */
export const numberPyramidReadingLimits: NumberPyramidReadingLimits = {
  listingCount: 12,
  roundCount: 4,
  remembersCandidates: true,
  calculatesSubstitutions: true,
  readsNeighborSums: true,
};

export type NumberPyramidReadingFeatures = {
  baseSize: number;
  /** 最後まで解ける、いちばん狭い読みの範囲。 */
  scope: NumberPyramidReadingScope;
  /** 足し引きで進めずに読む回数。空きが1マスだけ残る計算で進む所は、どのレベルでも数えない。 */
  readingCount: number;
  /** 空きが1マスだけ残る計算で進む回数。 */
  substitutionCount: number;
  /** いちばん多く絞り直す読みの、絞り直しの回数。 */
  maximumRoundCount: number;
  /** いちばん多く並べる読みの、通り数。 */
  maximumListingCount: number;
  /** いちばん多く当てはめる読みの、途中で捨てた並びも含めた数。 */
  maximumTriedCount: number;
  readingKinds: readonly NumberPyramidReadingKind[];
  emptyCellCount: number;
  /** 空きのうち、足し引きで決まるマスの数。 */
  sumCount: number;
  openingSumCount: number;
  /** 最後の読みの前までの、続けて足し引きする数の最大。 */
  longestSumRun: number;
  closingSumCount: number;
  /** 空きのうち、答えが3桁のマスの数。 */
  threeDigitCellCount: number;
};

export type NumberPyramidReadingAnalysis =
  | {
      status: "analyzed";
      features: NumberPyramidReadingFeatures;
      reading: NumberPyramidReading;
    }
  /** 仮に数を置いて先を追うか、上限を越えて並べないと解けない。 */
  | { status: "unsupported"; reason: "requires-trial" };

const THREE_DIGIT_MINIMUM = 100;

function listStalls({ steps }: NumberPyramidReading) {
  return steps.flatMap(({ stall }) => (stall === null ? [] : [stall]));
}

/** 空きが1マスだけ残る計算で進む所は、読みに数えない。 */
function listReadingStalls(reading: NumberPyramidReading) {
  return listStalls(reading).filter(({ kind }) => kind !== "substitution");
}

export function countNumberPyramidReadings(
  reading: NumberPyramidReading,
): number {
  return listReadingStalls(reading).length;
}

export function analyzeNumberPyramidReading(
  clues: NumberPyramidBoard,
  limits: NumberPyramidReadingLimits = numberPyramidReadingLimits,
): NumberPyramidReadingAnalysis {
  for (const scope of numberPyramidReadingScopes) {
    const reading = readNumberPyramid(clues, scope, limits);
    if (!reading.solved) {
      continue;
    }
    const stalls = listStalls(reading);
    const { sumRuns, cells } = reading;
    return {
      status: "analyzed",
      reading,
      features: {
        baseSize: clues.baseSize,
        scope,
        readingCount: countNumberPyramidReadings(reading),
        substitutionCount: stalls.filter(({ kind }) => kind === "substitution")
          .length,
        maximumRoundCount: Math.max(
          0,
          ...stalls.map(({ roundCount }) => roundCount),
        ),
        maximumListingCount: Math.max(
          0,
          ...stalls.map(({ listingCount }) => listingCount),
        ),
        maximumTriedCount: Math.max(
          0,
          ...stalls.map(({ triedCount }) => triedCount),
        ),
        readingKinds: [...new Set(stalls.map(({ kind }) => kind))],
        emptyCellCount: clues.cells.filter((clue) => clue === null).length,
        sumCount: sumRuns.reduce((sum, count) => sum + count, 0),
        openingSumCount: sumRuns[0] ?? 0,
        longestSumRun: Math.max(0, ...sumRuns.slice(0, -1)),
        closingSumCount: sumRuns.at(-1) ?? 0,
        threeDigitCellCount: cells.filter(
          (value, cellIndex) =>
            clues.cells[cellIndex] === null &&
            value !== null &&
            value >= THREE_DIGIT_MINIMUM,
        ).length,
      },
    };
  }
  return { status: "unsupported", reason: "requires-trial" };
}

/** 足し引きで決まったマスごとの、足し引きに使った2マス。 */
function findSumSources(
  clues: NumberPyramidBoard,
  steps: readonly NumberPyramidReadingStep[],
): Map<number, readonly number[]> {
  const sums = listNumberPyramidSums(clues.baseSize).map(
    ({ totalCellIndex, addendCellIndices }) => [
      totalCellIndex,
      ...addendCellIndices,
    ],
  );
  const known = new Set(
    [...clues.cells.keys()].filter(
      (cellIndex) => clues.cells[cellIndex] !== null,
    ),
  );
  const sources = new Map<number, readonly number[]>();
  for (const { cellIndices, stall } of steps) {
    for (const cellIndex of stall === null ? cellIndices : []) {
      const sum = sums.find(
        (group) =>
          group.includes(cellIndex) &&
          group.every((other) => other === cellIndex || known.has(other)),
      )!;
      sources.set(
        cellIndex,
        sum.filter((other) => other !== cellIndex),
      );
    }
    for (const cellIndex of cellIndices) {
      known.add(cellIndex);
    }
  }
  return sources;
}

/**
 * 下の段がそろうと残りが足し算で埋まる形で、遊ぶ人が入れるマス。
 * 最後の読みで決まるマスと、その後の足し引きは、下の段をそろえるのに要るものだけを数える。
 */
function listEnteredCells(
  clues: NumberPyramidBoard,
  { steps }: NumberPyramidReading,
): number[] {
  const sources = findSumSources(clues, steps);
  const lastReading = steps.findLastIndex(({ stall }) => stall !== null);
  const entered = new Set(
    steps
      .slice(0, Math.max(0, lastReading))
      .flatMap(({ cellIndices }) => cellIndices),
  );
  const pending = Array.from({ length: clues.baseSize }, (_, index) => index);
  for (
    let cellIndex = pending.pop();
    cellIndex !== undefined;
    cellIndex = pending.pop()
  ) {
    if (clues.cells[cellIndex] === null && !entered.has(cellIndex)) {
      entered.add(cellIndex);
      pending.push(...(sources.get(cellIndex) ?? []));
    }
  }
  return [...entered];
}

/** 1マスに数を入れるのに押す回数。マスを選ぶ1回と、桁の数。 */
function countKeyPresses(value: number): number {
  return 1 + String(value).length;
}

export function measureNumberPyramidWorkload(
  clues: NumberPyramidBoard,
  reading: NumberPyramidReading,
): NumberPyramidSolveWorkload {
  const entered = listEnteredCells(clues, reading);
  const sumCells = new Set(
    reading.steps.flatMap(({ cellIndices, stall }) =>
      stall === null ? cellIndices : [],
    ),
  );
  return {
    readingCount: countNumberPyramidReadings(reading),
    triedCount: listReadingStalls(reading).reduce(
      (sum, { triedCount }) => sum + triedCount,
      0,
    ),
    sumCount: entered.filter((cellIndex) => sumCells.has(cellIndex)).length,
    enteredCellCount: entered.length,
    keyPressCount: entered.reduce(
      (sum, cellIndex) => sum + countKeyPresses(reading.cells[cellIndex]!),
      0,
    ),
  };
}
