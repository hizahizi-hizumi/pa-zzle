import {
  isSettled,
  listOpeningsInSet,
  type OpeningMask,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  createPipePuzzleReadingState,
  PipePuzzleReadingState,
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
  const progress = { stepCount: 0, settledCount: 0 };
  /** 添字は、当てたパイプの数。同じ深さでは使い回せるので、選び方ごとに作らない。 */
  const states = [createPipePuzzleReadingState(board)];

  function getNextState(depth: number): PipePuzzleReadingState {
    const current = states[depth]!;
    const next = states[depth + 1] ?? new PipePuzzleReadingState(current.grid);
    states[depth + 1] = next;
    next.copyFrom(current);
    return next;
  }

  function listFewestChoiceCells({
    grid,
    orientations,
  }: PipePuzzleReadingState): { cells: number[]; choiceCount: number } {
    let choiceCount = Number.POSITIVE_INFINITY;
    let cells: number[] = [];
    for (const cell of grid.cells) {
      if (isSettled(orientations[cell]!)) {
        continue;
      }
      const count = listOpeningsInSet(orientations[cell]!).length;
      if (count < choiceCount) {
        choiceCount = count;
        cells = [];
      }
      if (count === choiceCount) {
        cells.push(cell);
      }
    }
    return { cells, choiceCount };
  }

  function measureFrom(depth: number): number {
    const key = String.fromCharCode(...states[depth]!.orientations);
    const known = chances.get(key);
    if (known !== undefined) {
      return known;
    }
    const { cells, choiceCount } = listFewestChoiceCells(states[depth]!);
    let total = 0;
    for (const cell of cells) {
      const next = getNextState(depth);
      next.orientations[cell] = 1 << answer[cell]!;
      readWithoutTrial(next, progress, [cell]);
      total += measureFrom(depth + 1) / choiceCount;
    }
    const chance = cells.length === 0 ? 1 : total / cells.length;
    chances.set(key, chance);
    return chance;
  }

  readWithoutTrial(states[0]!, progress);
  return Math.round(measureFrom(0) * CHANCE_SCALE) / CHANCE_SCALE;
}
