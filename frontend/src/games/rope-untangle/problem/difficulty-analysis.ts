import {
  countLookaheadMoves,
  countMinimumMoves,
  countSetAsideMoves,
  isSolvedByAnyFreeingOrder,
  type RopeSearchResult,
  searchAnySolution,
  searchFreeingSolution,
} from "@/games/rope-untangle/problem/generation/rope-solvers";
import { createRopeStateSpace } from "@/games/rope-untangle/problem/generation/rope-state-space";
import type { RopeUntangleProblem } from "@/games/rope-untangle/problem/problem";

/** 盤が良くなったかを、重なりの数だけで見たときと、ほどけたロープの数も見たときの、2通りの値。 */
export type RopeUntangleReadingCounts = {
  byCrossings: number;
  byCrossingsAndRopes: number;
};

export type RopeUntangleDifficultyFeatures = {
  holeCount: number;
  emptyHoleCount: number;
  pinnedEndCount: number;
  /** 今より良い盤へ着くまでに、続けて何手先まで読む必要があるか。6 は6手以上。 */
  lookaheadMoveCounts: RopeUntangleReadingCounts;
  /** 盤が良くならない「どける手」が、どんな解き方でも最低何回要るか。5 は5回以上。 */
  setAsideMoveCounts: RopeUntangleReadingCounts;
  /** 重なりのあるロープを、どのロープとも重ならない穴へ外す手だけで解けるか。 */
  solvedByFreeing: boolean;
  /** 外す手を、どの順で、どの穴へ打っても解けるか。 */
  solvedByAnyFreeingOrder: boolean;
  minimumMoveCount: number;
};

/** 探索ごとに、調べた盤の数。 */
export type RopeUntangleSearchEffort = {
  solvable: number;
  freeing: number;
  lookahead: RopeUntangleReadingCounts;
  setAside: RopeUntangleReadingCounts;
  shortest: number;
};

export type RopeUntangleDifficultyAnalysis =
  | {
      status: "analyzed";
      features: RopeUntangleDifficultyFeatures;
      effort: RopeUntangleSearchEffort;
    }
  /** 探索の上限を超えて、解けるかか特徴が分からない。 */
  | { status: "unsupported" }
  | { status: "invalid"; reason: "no-crossing" | "unsolvable" };

const noSearch: RopeSearchResult = { value: 0, openedCount: 0 };

export function analyzeRopeUntangleDifficulty({
  board,
  initialRopes,
}: RopeUntangleProblem): RopeUntangleDifficultyAnalysis {
  const space = createRopeStateSpace(board, initialRopes);
  const { countCrossings, measureTangle, start } = space;
  if (countCrossings(start) === 0) {
    return { status: "invalid", reason: "no-crossing" };
  }
  // 動かせない端が無ければ、必ず解ける。
  const solvable =
    board.pinnedHoles.length === 0 ? null : searchAnySolution(space);
  if (solvable?.value === 0) {
    return { status: "invalid", reason: "unsolvable" };
  }
  if (solvable?.value === null) {
    return { status: "unsupported" };
  }

  const lookahead = countLookaheadMoves(space, countCrossings);
  if (lookahead.value === null) {
    return { status: "unsupported" };
  }
  // ほどけたロープの数も見ると、先読みの手数は増えない。先読みが1手なら、どける手は要らない。
  const isShallow = lookahead.value === 1;
  const fineLookahead = isShallow
    ? { value: 1, openedCount: 0 }
    : countLookaheadMoves(space, measureTangle);
  const setAside = isShallow
    ? noSearch
    : countSetAsideMoves(space, countCrossings);
  const fineSetAside =
    fineLookahead.value === 1
      ? noSearch
      : countSetAsideMoves(space, measureTangle);
  if (
    fineLookahead.value === null ||
    setAside.value === null ||
    fineSetAside.value === null
  ) {
    return { status: "unsupported" };
  }

  const freeing = isShallow ? searchFreeingSolution(space) : noSearch;
  const solvedByFreeing = freeing.value !== null && freeing.value > 0;
  const shortest = countMinimumMoves(space);
  if (shortest.value === null) {
    return { status: "unsupported" };
  }
  return {
    status: "analyzed",
    features: {
      holeCount: board.holeCount,
      emptyHoleCount: board.holeCount - initialRopes.length * 2,
      pinnedEndCount: board.pinnedHoles.length,
      lookaheadMoveCounts: {
        byCrossings: lookahead.value,
        byCrossingsAndRopes: fineLookahead.value,
      },
      setAsideMoveCounts: {
        byCrossings: setAside.value,
        byCrossingsAndRopes: fineSetAside.value,
      },
      solvedByFreeing,
      solvedByAnyFreeingOrder:
        solvedByFreeing && isSolvedByAnyFreeingOrder(space),
      minimumMoveCount: shortest.value,
    },
    effort: {
      solvable: solvable?.openedCount ?? 0,
      freeing: freeing.openedCount,
      lookahead: {
        byCrossings: lookahead.openedCount,
        byCrossingsAndRopes: fineLookahead.openedCount,
      },
      setAside: {
        byCrossings: setAside.openedCount,
        byCrossingsAndRopes: fineSetAside.openedCount,
      },
      shortest: shortest.openedCount,
    },
  };
}
