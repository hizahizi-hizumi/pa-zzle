import type { ReadingMove } from "@/games/solitaire/problem/generation/reading-model";
import type { SolitaireSolveWorkload } from "@/games/solitaire/problem/workload";
import { SOLITAIRE_CARD_COUNT } from "@/games/solitaire/puzzle/card";

/**
 * 解き筋の作業の量を、遊ぶ画面で札を動かす手の数で数える。足場の札は1枚ずつ列へ置くので（`solution-replay.ts`）、
 * 1枚を1手と数える。
 */
export function measureSolitaireSolutionWorkload(
  solution: readonly ReadingMove[],
): SolitaireSolveWorkload {
  const transferCount = solution.reduce(
    (count, { kind, chain }) => count + 1 + (kind === "F" ? 0 : chain.length),
    0,
  );
  return { extraMoveCount: transferCount - SOLITAIRE_CARD_COUNT };
}
