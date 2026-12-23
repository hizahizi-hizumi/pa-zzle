import {
  KOTOBA_ATE_MARK_PATTERN_COUNT,
  type KotobaAteMarkTable,
} from "@/games/kotoba-ate/problem/generation/mark-table";

/** 残る言葉を分けた組の、数と大きさ。 */
type SplitSize = {
  groupCount: number;
  largestGroupSize: number;
  squaredGroupSizeSum: number;
};

/**
 * 次に入れる言葉の選び方。
 * - `expected`: 次に残る言葉の数の見込みを最も小さくする。
 * - `worst`: 最も多く残る場合の数を最も小さくする。
 */
export type KotobaAteNarrowingAim = "expected" | "worst";

const groupSizes = new Uint16Array(KOTOBA_ATE_MARK_PATTERN_COUNT);

function measureSplit(
  { words, patterns }: KotobaAteMarkTable,
  candidates: readonly number[],
  guess: number,
): SplitSize {
  const start = guess * words.length;
  groupSizes.fill(0);
  let groupCount = 0;
  let largestGroupSize = 0;
  let squaredGroupSizeSum = 0;
  for (const candidate of candidates) {
    const pattern = patterns[start + candidate]!;
    const size = groupSizes[pattern]! + 1;
    groupSizes[pattern] = size;
    if (size === 1) {
      groupCount += 1;
    }
    if (size > largestGroupSize) {
      largestGroupSize = size;
    }
    squaredGroupSizeSum += 2 * size - 1;
  }
  return { groupCount, largestGroupSize, squaredGroupSizeSum };
}

function getSplitCost(
  { groupCount, largestGroupSize, squaredGroupSizeSum }: SplitSize,
  aim: KotobaAteNarrowingAim,
  isCandidate: boolean,
  candidateCount: number,
): number {
  return aim === "expected"
    ? squaredGroupSizeSum - (isCandidate ? 1 : 0)
    : largestGroupSize * (candidateCount + 1) - groupCount;
}

/** 同点なら、残る言葉、一覧で先の言葉の順に選ぶ。 */
function chooseGuess(
  table: KotobaAteMarkTable,
  candidates: readonly number[],
  aim: KotobaAteNarrowingAim,
  probesOtherWords: boolean,
): number {
  if (candidates.length <= 2) {
    return candidates[0]!;
  }
  let chosen = candidates[0]!;
  let lowestCost = Number.POSITIVE_INFINITY;
  function consider(guess: number, isCandidate: boolean): void {
    const cost = getSplitCost(
      measureSplit(table, candidates, guess),
      aim,
      isCandidate,
      candidates.length,
    );
    if (cost < lowestCost) {
      lowestCost = cost;
      chosen = guess;
    }
  }
  for (const guess of candidates) {
    consider(guess, true);
  }
  if (probesOtherWords) {
    for (let guess = 0; guess < table.words.length; guess += 1) {
      consider(guess, false);
    }
  }
  return chosen;
}

/** よく絞る人が、残る言葉のそれぞれを何回目で当てるか。`candidates` と同じ並びで返す。 */
export function countKotobaAteCarefulGuesses(
  table: KotobaAteMarkTable,
  candidates: readonly number[],
  {
    aim,
    probesOtherWords,
  }: { aim: KotobaAteNarrowingAim; probesOtherWords: boolean },
): number[] {
  const guessCounts = new Map<number, number>();
  function narrow(left: readonly number[], guessNumber: number): void {
    const guess = chooseGuess(table, left, aim, probesOtherWords);
    const groups = new Map<number, number[]>();
    for (const candidate of left) {
      if (candidate === guess) {
        guessCounts.set(candidate, guessNumber);
        continue;
      }
      const pattern = table.patterns[guess * table.words.length + candidate]!;
      const group = groups.get(pattern);
      if (group) {
        group.push(candidate);
      } else {
        groups.set(pattern, [candidate]);
      }
    }
    for (const group of groups.values()) {
      narrow(group, guessNumber + 1);
    }
  }
  if (candidates.length > 0) {
    narrow(candidates, 1);
  }
  return candidates.map((candidate) => guessCounts.get(candidate)!);
}
