import type {
  RopeStateId,
  RopeStateSpace,
} from "@/games/rope-untangle/problem/generation/rope-state-space";
import {
  createTrialMoveLister,
  listOnwardMoves,
} from "@/games/rope-untangle/problem/generation/trial-solver";

/**
 * 先を読み切らずに動かす人の模型。どれも、直前の盤へ戻る手は打たない。
 * 解けないことは、難しいことの根拠にならない。
 */
export type NaiveRopeStrategy =
  /** 打てる手からでたらめに選ぶ。 */
  | { kind: "random" }
  /** ほどけたロープがいちばん増える手。増える手が無ければでたらめ。色の変わり方だけを見る人に当たる。 */
  | { kind: "untangling" }
  /** この手数までに重なりがいちばん減る道の、始めの手。減る道が無ければでたらめ。 */
  | { kind: "lookahead"; moveCount: 1 | 2 | 3 };

export type NaiveRopeAttempt = { solved: boolean; moveCount: number };

/** 盤ごとの道の良さを覚えておき、同じ問題を何度解かせても数え直さない。 */
export function createNaiveRopeSolver(space: RopeStateSpace) {
  const { start, countCrossings, countUntangledRopes, listMoves } = space;
  const listTrialMoves = createTrialMoveLister(space);

  function listUntanglingMoves(
    state: RopeStateId,
    nexts: readonly RopeStateId[],
  ): readonly RopeStateId[] {
    const most = Math.max(...nexts.map(countUntangledRopes));
    return most > countUntangledRopes(state)
      ? nexts.filter((next) => countUntangledRopes(next) === most)
      : nexts;
  }

  function listChoices(
    strategy: NaiveRopeStrategy,
    state: RopeStateId,
    previous: RopeStateId | null,
  ): readonly RopeStateId[] {
    if (strategy.kind === "lookahead") {
      return listTrialMoves(state, previous, strategy.moveCount);
    }
    const nexts = listOnwardMoves(listMoves(state).nexts, previous);
    return strategy.kind === "random"
      ? nexts
      : listUntanglingMoves(state, nexts);
  }

  return function solve(
    strategy: NaiveRopeStrategy,
    moveLimit: number,
    random: () => number,
  ): NaiveRopeAttempt {
    let previous: RopeStateId | null = null;
    let state = start;
    let moveCount = 0;
    while (countCrossings(state) > 0 && moveCount < moveLimit) {
      const choices = listChoices(strategy, state, previous);
      previous = state;
      state = choices[Math.floor(random() * choices.length)]!;
      moveCount += 1;
    }
    return { solved: countCrossings(state) === 0, moveCount };
  };
}
