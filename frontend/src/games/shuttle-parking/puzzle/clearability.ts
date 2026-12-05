import type {
  ShuttleParkingPuzzle,
  ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";
import {
  AnalysisGame,
  createAnalysisStateKey,
} from "@/games/shuttle-parking/puzzle/state-game";

/**
 * 1問でたどる状態の数の上限。状態は速い盤面（`AnalysisGame`）の数え方で、同じ色・同じ定員の待機車を入れ替えた盤面を1つと数える。
 * 問題集の全問が上限の中に収まることを、生成スクリプトの `--verify` で確かめるので、プレイ中の判定は上限の中で終わる。
 * レベル1〜4の車12台・8×8 の全2,000問では最も多い問題で4,664、レベル5の試作（車32〜33台・11×11）では8,811。
 */
export const SHUTTLE_PARKING_STATE_LIMIT = 50_000;

/** 最初の盤面からたどれる状態の数。上限を超えたら `RangeError`。 */
export function countShuttleParkingStates(
  puzzle: ShuttleParkingPuzzle,
  limit = SHUTTLE_PARKING_STATE_LIMIT,
): number {
  const game = new AnalysisGame(puzzle);
  const seen = new Set([createAnalysisStateKey(game.start)]);
  const pending = [game.start];
  while (pending.length > 0) {
    const state = pending.pop()!;
    for (const carId of game.moves(state)) {
      const next = game.step(state, carId);
      const key = createAnalysisStateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      if (seen.size > limit) {
        throw new RangeError(
          `Shuttle parking problem has more than ${limit} states`,
        );
      }
      pending.push(next);
    }
  }
  return seen.size;
}

export type ShuttleParkingClearability = {
  /** この状態から、どこかの順で車を出せば全員を送り出せるか。 */
  canClear: (state: ShuttleParkingState) => boolean;
};

/** 問いごとの結果を覚えて、上限の中で状態をたどる。上限を超えたら `RangeError`。 */
export function createShuttleParkingClearability(
  puzzle: ShuttleParkingPuzzle,
  limit = SHUTTLE_PARKING_STATE_LIMIT,
): ShuttleParkingClearability {
  const game = new AnalysisGame(puzzle, puzzle.bayCount, limit);
  return {
    canClear: (state) => game.wins(game.fromPuzzleState(state)),
  };
}
