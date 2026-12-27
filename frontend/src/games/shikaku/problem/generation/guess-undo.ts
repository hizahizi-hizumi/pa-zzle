import { createProblemSeededRandom } from "@/games/problem-seed";
import { playShikakuNaively } from "@/games/shikaku/problem/generation/naive-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import type { ShikakuProblem } from "@/games/shikaku/problem/problem";

const attemptCount = 40;

const placementBudgetPerClue = 5;

/**
 * 基本の読みを使い切り、止まった所だけ当てずっぽうする人が、1回解く間に戻す回数の平均。
 * 小さいほど、先を読まずに試し置きだけで解ける。`seed` が同じなら同じ値になる。
 */
export function measureShikakuGuessUndoAverage(
  { board }: ShikakuProblem,
  seed: string,
): number {
  const readingBoard = createShikakuReadingBoard(board);
  const placementBudget =
    readingBoard.initialState.length * placementBudgetPerClue;
  let undoCount = 0;
  for (let attempt = 0; attempt < attemptCount; attempt += 1) {
    undoCount += playShikakuNaively(
      readingBoard,
      "basic",
      createProblemSeededRandom(`shikaku-guess:${seed}:${attempt}`),
      placementBudget,
    ).undoCount;
  }
  return undoCount / attemptCount;
}
