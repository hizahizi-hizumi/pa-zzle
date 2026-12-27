import type { ReadingMove } from "@/games/solitaire/problem/generation/reading-model";
import type { SolitaireSolveWorkload } from "@/games/solitaire/problem/workload";
import { SOLITAIRE_CARD_COUNT } from "@/games/solitaire/puzzle/card";

export function measureSolitaireSolutionWorkload(
  solution: readonly ReadingMove[],
): SolitaireSolveWorkload {
  const transferCount = solution.reduce(
    (count, { kind, chain }) => count + 1 + (kind === "F" ? 0 : chain.length),
    0,
  );
  return { extraMoveCount: transferCount - SOLITAIRE_CARD_COUNT };
}
