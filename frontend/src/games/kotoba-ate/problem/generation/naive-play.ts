import {
  type KotobaAteMarkTable,
  listKotobaAteMatchingWords,
} from "@/games/kotoba-ate/problem/generation/mark-table";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

/** 印に合う言葉のどれかを、見比べずに入れ続ける人が、何回目で当てるか。 */
export function countKotobaAteNaiveGuesses(
  table: KotobaAteMarkTable,
  candidates: readonly number[],
  answer: number,
  random: ProblemRandom,
): number {
  let left = candidates;
  for (let guessCount = 1; ; guessCount += 1) {
    const guess = pickProblemValue(left, random);
    if (guess === answer) {
      return guessCount;
    }
    left = listKotobaAteMatchingWords(table, left, guess, answer).filter(
      (candidate) => candidate !== guess,
    );
  }
}
