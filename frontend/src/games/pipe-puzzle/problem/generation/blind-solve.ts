import {
  isSettled,
  listOpeningsInSet,
  type OpeningMask,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  createPipePuzzleReadingState,
  type PipePuzzleReadingState,
  readWithoutTrial,
} from "@/games/pipe-puzzle/problem/generation/reading-state";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";

const CHANCE_SCALE = 1_000_000;

/**
 * 端・隣・輪・閉じたまとまりだけを読み、残りを当てずっぽうで決める人が、1回も外さずに解ける見込み。
 * 残った向きがいちばん少ないパイプから1本、向きを1つ、どちらも均等に選び、決まる所を全部進めて、また選ぶ。
 * 答えは1つなので、外さないのは毎回答えの向きを選んだときだけになる。全部の選び方を足し合わせるので、乱数は使わない。
 */
export function measureBlindSolveChance(
  board: PipePuzzleBoard,
  answer: readonly OpeningMask[],
): number {
  const chances = new Map<string, number>();

  function measureFrom(state: PipePuzzleReadingState): number {
    const key = state.orientations.join();
    const known = chances.get(key);
    if (known !== undefined) {
      return known;
    }
    let fewestCount = Number.POSITIVE_INFINITY;
    let cells: number[] = [];
    for (const cell of state.grid.cells) {
      const orientations = state.orientations[cell]!;
      if (isSettled(orientations)) {
        continue;
      }
      const count = listOpeningsInSet(orientations).length;
      if (count < fewestCount) {
        fewestCount = count;
        cells = [];
      }
      if (count === fewestCount) {
        cells.push(cell);
      }
    }
    let total = 0;
    for (const cell of cells) {
      const next = state.clone();
      next.orientations[cell] = 1 << answer[cell]!;
      readWithoutTrial(next, { stepCount: 0, settledCount: 0 }, [cell]);
      total += measureFrom(next) / fewestCount;
    }
    const chance = cells.length === 0 ? 1 : total / cells.length;
    chances.set(key, chance);
    return chance;
  }

  const state = createPipePuzzleReadingState(board);
  readWithoutTrial(state, { stepCount: 0, settledCount: 0 });
  return Math.round(measureFrom(state) * CHANCE_SCALE) / CHANCE_SCALE;
}
