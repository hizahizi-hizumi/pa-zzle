import type { PipePuzzleProblemIdentity } from "@/games/pipe-puzzle/problem/problem";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";
import { countPipeTurns } from "@/games/pipe-puzzle/puzzle/pipe";
import { isPipePuzzleSolved } from "@/games/pipe-puzzle/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

/**
 * 問題の identity から決まる最初の向き。全部に水が届いた向きは引き直す。
 * 問題集は向きを持たないので、ここの乱数の使い方を変えると、同じ問題の最初の向きが変わる。
 */
export function createPipePuzzleInitialTurns(
  board: PipePuzzleBoard,
  { generatorVersion, seed, conditions }: PipePuzzleProblemIdentity,
): readonly number[] {
  const { difficulty, columns, rows } = conditions;
  const random = createProblemSeededRandom(
    `pipe-puzzle-turns:${generatorVersion}:${difficulty}:${columns}x${rows}:${seed}`,
  );
  function drawTurns(): number[] {
    return board.pipes.map((kind) =>
      Math.floor(random() * countPipeTurns(kind)),
    );
  }
  let turns = drawTurns();
  while (isPipePuzzleSolved(board, turns)) {
    turns = drawTurns();
  }
  return turns;
}
