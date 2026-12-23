import type {
  ShuttleParkingPuzzle,
  ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";
import {
  type SearchState,
  StateGame,
} from "@/games/shuttle-parking/puzzle/state-game";

/** 難易度の分析は、たどる状態がこの数を超える問題を除く。 */
export const SHUTTLE_PARKING_STATE_LIMIT = 50_000;

export type ShuttleParkingClearability = {
  canClear: (state: ShuttleParkingState) => boolean;
};

/** 判定した結果を覚えるので、同じ問題では使い回す。たどる状態が上限を超えると `canClear` が `RangeError` を投げる。 */
export function createShuttleParkingClearability(
  puzzle: ShuttleParkingPuzzle,
  limit = SHUTTLE_PARKING_STATE_LIMIT,
): ShuttleParkingClearability {
  const game = new StateGame(puzzle);
  const known = new Map<string, boolean>();

  function canClear(state: SearchState): boolean {
    if (game.isCleared(state)) return true;
    const key = game.createKey(state);
    const cached = known.get(key);
    if (cached !== undefined) return cached;
    if (known.size >= limit) {
      throw new RangeError(
        `Shuttle parking problem has more than ${limit} states`,
      );
    }
    const result = game
      .listExitableCarIds(state)
      .some((carId) => canClear(game.exit(state, carId)));
    known.set(key, result);
    return result;
  }

  return { canClear: (state) => canClear(game.fromPuzzleState(state)) };
}
