import type {
  RopeStateId,
  RopeStateSpace,
} from "@/games/rope-untangle/problem/generation/rope-state-space";

/** 道の良さ。小さいほど良い。着いた盤の重なりの数を先に比べ、同じなら早く着く道を良いとする。 */
type PathScore = number;

const CROSSING_WEIGHT = 16;

/**
 * 直前の盤へ戻らずに、決まった手数までを試す人が選びうる手。その手数までに重なりがいちばん減る道の、始めの手を返す。
 * 重なりが減る道が無ければ、打てる手の全部を返す。
 */
export function createTrialMoveLister({
  countCrossings,
  listMoves,
}: RopeStateSpace) {
  const scoresByDepth: Map<RopeStateId, PathScore>[] = [];

  function scoreBestPath(state: RopeStateId, moveCount: number): PathScore {
    const standing = countCrossings(state) * CROSSING_WEIGHT;
    if (moveCount === 0 || standing === 0) {
      return standing;
    }
    scoresByDepth[moveCount] ??= new Map();
    const known = scoresByDepth[moveCount].get(state);
    if (known !== undefined) {
      return known;
    }
    let best = standing;
    for (const next of listMoves(state).nexts) {
      best = Math.min(best, scoreBestPath(next, moveCount - 1) + 1);
    }
    scoresByDepth[moveCount].set(state, best);
    return best;
  }

  return function listTrialMoves(
    state: RopeStateId,
    previous: RopeStateId | null,
    trialDepth: number,
  ): readonly RopeStateId[] {
    const nexts = listOnwardMoves(listMoves(state).nexts, previous);
    const scores = nexts.map((next) => scoreBestPath(next, trialDepth - 1));
    const best = Math.min(...scores);
    return Math.floor(best / CROSSING_WEIGHT) < countCrossings(state)
      ? nexts.filter((_, index) => scores[index] === best)
      : nexts;
  };
}

/** 直前の盤へ戻る手を除く。それしか無ければ除かない。 */
export function listOnwardMoves(
  nexts: readonly RopeStateId[],
  previous: RopeStateId | null,
): readonly RopeStateId[] {
  const onward = nexts.filter((next) => next !== previous);
  return onward.length > 0 ? onward : nexts;
}

/**
 * 決まった手数までを試す人が、`moveLimit` 手以内に解く確率。選びうる手はどれも同じ確率で打つ。
 * 乱数を使わず、盤ごとにそこへ着く確率を1手ずつ送って求めるので、同じ問題ではいつも同じ値になる。
 */
export function calculateTrialSolvedShare(
  space: RopeStateSpace,
  trialDepth: number,
  moveLimit: number,
): number {
  const { start, countCrossings, countNecessaryMoves } = space;
  const listTrialMoves = createTrialMoveLister(space);
  // 同じ盤でも、直前の盤が違えば打てる手が違う。
  let standing = new Map<RopeStateId, Map<RopeStateId | null, number>>([
    [start, new Map([[null, 1]])],
  ]);
  let solvedShare = 0;
  for (let rest = moveLimit - 1; rest >= 0; rest -= 1) {
    const ahead: typeof standing = new Map();
    for (const [state, shares] of standing) {
      for (const [previous, share] of shares) {
        const choices = listTrialMoves(state, previous, trialDepth);
        for (const next of choices) {
          const nextShare = share / choices.length;
          if (countCrossings(next) === 0) {
            solvedShare += nextShare;
          } else if (countNecessaryMoves(next) <= rest) {
            const arrivals = ahead.get(next) ?? new Map();
            arrivals.set(state, (arrivals.get(state) ?? 0) + nextShare);
            ahead.set(next, arrivals);
          }
        }
      }
    }
    standing = ahead;
  }
  return solvedShare;
}
