import type { HitofudePuzzleBoard } from "@/games/hitofude-puzzle/puzzle/board";

export type HitofudePuzzlePuzzleState = {
  path: readonly number[];
};

export function createInitialHitofudePuzzleState(
  board: HitofudePuzzleBoard,
): HitofudePuzzlePuzzleState {
  return { path: [board.start] };
}

export function getHitofudePuzzleHead(
  state: HitofudePuzzlePuzzleState,
): number {
  return state.path.at(-1)!;
}
