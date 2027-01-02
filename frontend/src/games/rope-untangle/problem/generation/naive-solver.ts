import type {
  RopeStateId,
  RopeStateSpace,
} from "@/games/rope-untangle/problem/generation/rope-state-space";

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

/** 道の良さ。小さいほど良い。着いた盤の重なりの数を先に比べ、同じなら早く着く道を良いとする。 */
type PathScore = number;

const STEP_WEIGHT = 1;
const CROSSING_WEIGHT = 16;

/** 盤ごとの道の良さを覚えておき、同じ問題を何度解かせても数え直さない。 */
export function createNaiveRopeSolver(space: RopeStateSpace) {
  const { start, countCrossings, countUntangledRopes, listMoves } = space;
  const scores = [1, 2].map(() => new Map<RopeStateId, PathScore>());

  function scoreBestPath(state: RopeStateId, moveCount: number): PathScore {
    const standing = countCrossings(state) * CROSSING_WEIGHT;
    if (moveCount === 0 || standing === 0) {
      return standing;
    }
    const known = scores[moveCount - 1]!.get(state);
    if (known !== undefined) {
      return known;
    }
    let best = standing;
    for (const next of listMoves(state).nexts) {
      best = Math.min(best, scoreBestPath(next, moveCount - 1) + STEP_WEIGHT);
    }
    scores[moveCount - 1]!.set(state, best);
    return best;
  }

  /** その人の目に、今より良くなると映る手のうち、いちばん良い手。無ければ打てる手の全部。 */
  function listAppealingNexts(
    strategy: NaiveRopeStrategy,
    state: RopeStateId,
    nexts: readonly RopeStateId[],
  ): readonly RopeStateId[] {
    if (strategy.kind === "random") {
      return nexts;
    }
    const nextScores = nexts.map((next) =>
      strategy.kind === "untangling"
        ? -countUntangledRopes(next)
        : scoreBestPath(next, strategy.moveCount - 1),
    );
    const best = Math.min(...nextScores);
    const improves =
      strategy.kind === "untangling"
        ? best < -countUntangledRopes(state)
        : Math.floor(best / CROSSING_WEIGHT) < countCrossings(state);
    return improves
      ? nexts.filter((_, index) => nextScores[index] === best)
      : nexts;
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
      const { nexts } = listMoves(state);
      const onward = nexts.filter((next) => next !== previous);
      const choices = listAppealingNexts(
        strategy,
        state,
        onward.length > 0 ? onward : nexts,
      );
      previous = state;
      state = choices[Math.floor(random() * choices.length)]!;
      moveCount += 1;
    }
    return { solved: countCrossings(state) === 0, moveCount };
  };
}
