import type {
  RopeStateId,
  RopeStateSpace,
} from "@/games/rope-untangle/problem/generation/rope-state-space";

/** 探索の結果と、そこまでに調べた盤の数。上限を超えて分からなければ `value` が `null`。 */
export type RopeSearchResult = { value: number | null; openedCount: number };

/** 盤の良さの測り方。小さいほど良く、全部ほどけた盤で 0。 */
export type RopeProgressMeasure = (state: RopeStateId) => number;

/**
 * 計算の都合で決めた上限で、人の能力ではない。
 * 変えると、評価できない問題が変わり、問題集が変わる。
 */
export const ropeSearchLimits = {
  shortestNodeCount: 60_000,
  solvableStateCount: 20_000,
  freeingStateCount: 40_000,
  lookaheadStateCount: 60_000,
  setAsideStateCount: 60_000,
} as const;

/** この値は「この値以上」を表す。1つ下の値までを調べて解けなければ、この値にする。 */
export const ropeSearchCeilings = {
  lookaheadMoveCount: 6,
  setAsideMoveCount: 5,
} as const;

/** 番号の集まり。`clear` を、中身の数によらない手間で済ませる。 */
function createStateSet() {
  const marks: number[] = [];
  let currentMark = 1;
  let size = 0;
  return {
    /** 新しく入れたら `true`。 */
    add(state: RopeStateId): boolean {
      if (marks[state] === currentMark) {
        return false;
      }
      marks[state] = currentMark;
      size += 1;
      return true;
    },
    has: (state: RopeStateId) => marks[state] === currentMark,
    clear() {
      currentMark += 1;
      size = 0;
    },
    getSize: () => size,
  };
}

/** 幅優先で調べた、解けるまでの最も少ない手数。解けなければ 0。 */
function countMovesToSolve(
  { start, countCrossings, listMoves }: RopeStateSpace,
  onlyFreeing: boolean,
  stateLimit: number,
): RopeSearchResult {
  const seen = createStateSet();
  seen.add(start);
  let line: RopeStateId[] = [start];
  let openedCount = 0;
  for (let moveCount = 1; line.length > 0; moveCount += 1) {
    const ahead: RopeStateId[] = [];
    for (const state of line) {
      const { nexts, frees } = listMoves(state);
      for (const [index, next] of nexts.entries()) {
        if (seen.has(next) || (onlyFreeing && !frees[index])) {
          continue;
        }
        if (countCrossings(next) === 0) {
          return { value: moveCount, openedCount };
        }
        seen.add(next);
        ahead.push(next);
      }
    }
    openedCount = seen.getSize();
    if (openedCount > stateLimit) {
      return { value: null, openedCount };
    }
    line = ahead;
  }
  return { value: 0, openedCount };
}

/** 解けるか。どの手も次の1手で戻せるので、始めの盤から解ければ、途中のどの盤からも解ける。 */
export function searchAnySolution(space: RopeStateSpace): RopeSearchResult {
  return countMovesToSolve(space, false, ropeSearchLimits.solvableStateCount);
}

/** 重なりのあるロープを、どのロープとも重ならない穴へ外す手だけで解けるか。 */
export function searchFreeingSolution(space: RopeStateSpace): RopeSearchResult {
  return countMovesToSolve(space, true, ropeSearchLimits.freeingStateCount);
}

/** 外す手だけを、どの順で、どの穴へ打っても解けるか。 */
export function isSolvedByAnyFreeingOrder({
  start,
  countCrossings,
  listMoves,
}: RopeStateSpace): boolean {
  const verdicts = new Map<RopeStateId, boolean>();
  function check(state: RopeStateId): boolean {
    if (countCrossings(state) === 0) {
      return true;
    }
    const known = verdicts.get(state);
    if (known !== undefined) {
      return known;
    }
    const { nexts, frees } = listMoves(state);
    const freed = nexts.filter((_, index) => frees[index]);
    const verdict = freed.length > 0 && freed.every(check);
    verdicts.set(state, verdict);
    return verdict;
  }
  return check(start);
}

/**
 * どける手（盤が良くならない手）が、どんな長さの解き方でも最低何回要るか。
 * 最短の解き方に限らないので、遠回りの解き方を見つけても値は変わらない。
 */
export function countSetAsideMoves(
  { start, listMoves }: RopeStateSpace,
  measure: RopeProgressMeasure,
): RopeSearchResult {
  const seen = createStateSet();
  seen.add(start);
  let line: RopeStateId[] = [start];
  let openedCount = 0;
  // 同じ回数で行ける盤を、良くなる手で行ける所まで全部広げてから、どける手を1回足す。
  for (
    let count = 0;
    count < ropeSearchCeilings.setAsideMoveCount;
    count += 1
  ) {
    const waiting = [...line];
    const edge: RopeStateId[] = [];
    while (waiting.length > 0) {
      const state = waiting.pop()!;
      const progress = measure(state);
      for (const next of listMoves(state).nexts) {
        if (seen.has(next)) {
          continue;
        }
        const nextProgress = measure(next);
        if (nextProgress >= progress) {
          edge.push(next);
        } else if (nextProgress === 0) {
          return { value: count, openedCount };
        } else {
          seen.add(next);
          waiting.push(next);
        }
      }
      openedCount = seen.getSize();
      if (openedCount > ropeSearchLimits.setAsideStateCount) {
        return { value: null, openedCount };
      }
    }
    line = edge.filter((state) => seen.add(state));
  }
  return { value: ropeSearchCeilings.setAsideMoveCount, openedCount };
}

/**
 * 先読みの手数。「h 手以内で、今より良い盤へ着く」ことだけを繰り返して解けるときの、最も小さい h。
 * 手を選ぶ順や、同じ良さの盤の扱いに依らない。
 */
export function countLookaheadMoves(
  { start, listMoves }: RopeStateSpace,
  measure: RopeProgressMeasure,
): RopeSearchResult {
  const reached = createStateSet();
  const nearby = createStateSet();
  let openedCount = 0;
  for (
    let depth = 1;
    depth < ropeSearchCeilings.lookaheadMoveCount;
    depth += 1
  ) {
    reached.clear();
    reached.add(start);
    const waiting: RopeStateId[] = [start];
    let solved = false;
    while (waiting.length > 0 && !solved) {
      const state = waiting.pop()!;
      const progress = measure(state);
      nearby.clear();
      nearby.add(state);
      let line: RopeStateId[] = [state];
      for (let step = 0; step < depth; step += 1) {
        const ahead: RopeStateId[] = [];
        for (const current of line) {
          for (const next of listMoves(current).nexts) {
            if (!nearby.add(next)) {
              continue;
            }
            const nextProgress = measure(next);
            if (nextProgress < progress) {
              solved ||= nextProgress === 0;
              if (reached.add(next)) {
                waiting.push(next);
              }
            }
            // 良い盤を通り過ぎて、今よりは良い別の盤へ着く道も数える。
            ahead.push(next);
          }
        }
        line = ahead;
      }
      openedCount += nearby.getSize();
      if (openedCount > ropeSearchLimits.lookaheadStateCount) {
        return { value: null, openedCount };
      }
    }
    if (solved) {
      return { value: depth, openedCount };
    }
  }
  return { value: ropeSearchCeilings.lookaheadMoveCount, openedCount };
}

class NodeLimitExceeded extends Error {}

/** 最短手数。始めの盤が解けることを確かめてから呼ぶ。 */
export function countMinimumMoves(space: RopeStateSpace): RopeSearchResult {
  const { start, countCrossings, countNecessaryMoves, listMoves } = space;
  /** その盤から解くのに、少なくとも要ると分かった手数。 */
  const lowerBounds: number[] = [];
  const sortedNexts: (readonly RopeStateId[] | undefined)[] = [];
  let openedCount = 0;

  function listPromisingNexts(state: RopeStateId): readonly RopeStateId[] {
    const nexts =
      sortedNexts[state] ??
      listMoves(state).nexts.toSorted(
        (first, second) => countCrossings(first) - countCrossings(second),
      );
    sortedNexts[state] = nexts;
    return nexts;
  }

  function isSolvableWithin(state: RopeStateId, moveCount: number): boolean {
    if (
      countNecessaryMoves(state) > moveCount ||
      (lowerBounds[state] ?? 0) > moveCount
    ) {
      return false;
    }
    if (countCrossings(state) === 0) {
      return true;
    }
    openedCount += 1;
    if (openedCount > ropeSearchLimits.shortestNodeCount) {
      throw new NodeLimitExceeded();
    }
    if (
      listPromisingNexts(state).some((next) =>
        isSolvableWithin(next, moveCount - 1),
      )
    ) {
      return true;
    }
    lowerBounds[state] = moveCount + 1;
    return false;
  }

  try {
    let moveCount = countNecessaryMoves(start);
    while (!isSolvableWithin(start, moveCount)) {
      moveCount += 1;
    }
    return { value: moveCount, openedCount };
  } catch (error) {
    if (error instanceof NodeLimitExceeded) {
      return { value: null, openedCount };
    }
    throw error;
  }
}
