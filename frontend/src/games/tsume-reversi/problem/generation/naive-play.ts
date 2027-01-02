import { type ProblemRandom, shuffleProblemValues } from "@/games/problem-seed";
import {
  countFlips,
  createGlanceScorer,
  pickBestLookingMoves,
  sortByLooks,
  type TsumeReversiMoveScorer,
} from "@/games/tsume-reversi/problem/generation/glance";
import type {
  TsumeReversiReadingPosition,
  TsumeReversiReadingTree,
} from "@/games/tsume-reversi/problem/generation/reading-tree";
import { isTsumeReversiCorner } from "@/games/tsume-reversi/puzzle/board";

/** 先を読まずに、見た目だけで手を選ぶ解き方。 */
export const tsumeReversiNaiveWays = [
  "random",
  "most-flips",
  "corner-first",
  "fewest-replies",
  "glance",
] as const;

export type TsumeReversiNaiveWay = (typeof tsumeReversiNaiveWays)[number];

function createScorer(
  tree: TsumeReversiReadingTree,
  way: TsumeReversiNaiveWay,
): TsumeReversiMoveScorer {
  switch (way) {
    case "random":
      return () => [];
    case "most-flips":
      return (reading) => [countFlips(reading)];
    case "corner-first":
      return (reading) => [
        Number(isTsumeReversiCorner(reading.move.cellIndex)),
        countFlips(reading),
      ];
    case "fewest-replies":
      return ({ next }) => [
        next.isAllBlack ? 1 : -tree.listMoves(next, "white").length,
      ];
    case "glance":
      return createGlanceScorer(tree, { comparesFlips: true });
  }
}

/** 足す順による小数の誤差を落とす桁。残すと、レベルの境目ちょうどの問題が、盤の向きで別のレベルになる。 */
const RATE_DIGITS = 12;

/** 待ったを使わずに解ける割合。同じ良さに見える手は等しい確率で選び、白はいちばん困る手を打つ。 */
export function measureTsumeReversiNaiveClearRate(
  tree: TsumeReversiReadingTree,
  start: TsumeReversiReadingPosition,
  way: TsumeReversiNaiveWay,
): number {
  const scoreMove = createScorer(tree, way);
  const known = new Map<TsumeReversiReadingPosition, number>();

  function measure(position: TsumeReversiReadingPosition): number {
    let rate = known.get(position);
    if (rate === undefined) {
      const chosen = pickBestLookingMoves(
        tree.judgeBlackMoves(position),
        scoreMove,
      );
      let total = 0;
      for (const { isRight, next } of chosen) {
        if (isRight) {
          total += Math.min(
            1,
            ...tree
              .listNextBlackTurns(next, "every")
              .map((turn) => (turn === null ? 0 : measure(turn))),
          );
        }
      }
      rate = total / chosen.length;
      known.set(position, rate);
    }
    return rate;
  }

  return Number(measure(start).toFixed(RATE_DIGITS));
}

export type TsumeReversiTrialResult = {
  placedCount: number;
  undoCount: number;
  /** 全部黒にできる盤から、できない盤にした手の数。 */
  wrongMoveCount: number;
  cleared: boolean;
};

/**
 * 1手打っては白の打ち返しを見て、角を取られるか打てなくなったら待ったで戻し、まだ試していない手を打つ。
 * 置いた石が `placementLimit` に着いたら、解けていなくても止める。
 */
export function tryTsumeReversiWithUndo(
  tree: TsumeReversiReadingTree,
  start: TsumeReversiReadingPosition,
  {
    triesGlanceFirst,
    placementLimit,
    random,
  }: {
    triesGlanceFirst: boolean;
    placementLimit: number;
    random: ProblemRandom;
  },
): TsumeReversiTrialResult {
  const scoreMove = createScorer(tree, "glance");
  const result = {
    placedCount: 0,
    undoCount: 0,
    wrongMoveCount: 0,
    cleared: false,
  };

  /** もう戻って試す必要が無ければ true。 */
  function tryFrom(
    position: TsumeReversiReadingPosition,
    isClearable: boolean,
  ): boolean {
    const shuffled = shuffleProblemValues(
      tree.judgeBlackMoves(position),
      random,
    );
    const ordered = triesGlanceFirst
      ? sortByLooks(shuffled, scoreMove)
      : shuffled;
    for (const { isRight, next } of ordered) {
      result.placedCount += 1;
      if (isClearable && !isRight) result.wrongMoveCount += 1;
      if (next.isAllBlack) {
        result.cleared = true;
        return true;
      }
      if (result.placedCount >= placementLimit) return true;
      const [turn] = tree.listNextBlackTurns(next, "app");
      if (
        turn &&
        !turn.hasWhiteCorner &&
        tryFrom(turn, isClearable && isRight)
      ) {
        return true;
      }
      result.undoCount += 1;
    }
    return false;
  }

  tryFrom(start, true);
  return result;
}
