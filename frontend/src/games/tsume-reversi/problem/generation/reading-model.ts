import {
  createGlanceScorer,
  pickBestLookingMoves,
} from "@/games/tsume-reversi/problem/generation/glance";
import type {
  TsumeReversiConsideredReplies,
  TsumeReversiReadingPosition,
  TsumeReversiReadingTree,
} from "@/games/tsume-reversi/problem/generation/reading-tree";

/** 何手か先まで読んで分かること。黒は大きい方へ、白は小さい方へ進める。 */
const outlooks = { lost: -1, unknown: 0, cleared: 1 } as const;

type Outlook = (typeof outlooks)[keyof typeof outlooks];

/**
 * 先を読まなくても、盤を見て全部黒にできないと分かる白。後のものは、前のものも含む。
 * - `corners`: 角の白。
 * - `fixed-stones`: 通る4本の線が全部埋まった白。
 * - `lost-edges`: 白の並びへ続く空きが無くなるなどして、もう黒にならない辺の白。
 */
type VisibleLoss = "corners" | "fixed-stones" | "lost-edges";

function createLossCheck(
  tree: TsumeReversiReadingTree,
  visibleLoss: VisibleLoss,
): (position: TsumeReversiReadingPosition) => boolean {
  switch (visibleLoss) {
    case "corners":
      return ({ hasWhiteCorner }) => hasWhiteCorner;
    case "fixed-stones":
      return (position) => tree.hasFixedWhite(position);
    case "lost-edges":
      return (position) =>
        tree.hasFixedWhite(position) || tree.hasLostEdge(position);
  }
}

/** 黒の手で数えて決まった手数だけ先を読む。その間の白の打ち返しは全部読む。 */
class TsumeReversiLookahead {
  readonly #tree: TsumeReversiReadingTree;
  readonly #isVisiblyLost: (position: TsumeReversiReadingPosition) => boolean;
  /** 白番の盤ごとの、残りの手数を添え字にした答え。 */
  readonly #outlooks = new Map<
    TsumeReversiReadingPosition,
    (Outlook | undefined)[]
  >();
  #readPositionCount = 0;

  constructor(tree: TsumeReversiReadingTree, visibleLoss: VisibleLoss) {
    this.#tree = tree;
    this.#isVisiblyLost = createLossCheck(tree, visibleLoss);
  }

  /** 読んだ白番の盤の数。残りの手数が違えば、別に数える。 */
  get readPositionCount(): number {
    return this.#readPositionCount;
  }

  lookWithWhiteToMove(
    position: TsumeReversiReadingPosition,
    blackTurnsAhead: number,
  ): Outlook {
    if (position.isAllBlack) return outlooks.cleared;
    if (this.#isVisiblyLost(position)) return outlooks.lost;
    let known = this.#outlooks.get(position);
    if (known === undefined) {
      known = [];
      this.#outlooks.set(position, known);
    }
    let outlook = known[blackTurnsAhead];
    if (outlook === undefined) {
      outlook = this.#readWhiteReplies(position, blackTurnsAhead);
      known[blackTurnsAhead] = outlook;
      this.#readPositionCount += 1;
    }
    return outlook;
  }

  #readWhiteReplies(
    position: TsumeReversiReadingPosition,
    blackTurnsAhead: number,
  ): Outlook {
    const replies = this.#tree.listMoves(position, "white");
    if (replies.length === 0) {
      return this.#tree.canMove(position, "black")
        ? this.#lookWithBlackToMove(position, blackTurnsAhead)
        : outlooks.lost;
    }
    let worst: Outlook = outlooks.cleared;
    for (const { next } of replies) {
      const outlook = this.#lookWithBlackToMove(next, blackTurnsAhead);
      if (outlook < worst) worst = outlook;
      if (worst === outlooks.lost) break;
    }
    return worst;
  }

  #lookWithBlackToMove(
    position: TsumeReversiReadingPosition,
    blackTurnsAhead: number,
  ): Outlook {
    if (this.#isVisiblyLost(position)) return outlooks.lost;
    const moves = this.#tree.listMoves(position, "black");
    if (moves.length === 0) {
      return this.#tree.canMove(position, "white")
        ? this.lookWithWhiteToMove(position, blackTurnsAhead)
        : outlooks.lost;
    }
    if (blackTurnsAhead === 0) return outlooks.unknown;
    let best: Outlook = outlooks.lost;
    for (const { next } of moves) {
      const outlook = this.lookWithWhiteToMove(next, blackTurnsAhead - 1);
      if (outlook > best) best = outlook;
      if (best === outlooks.cleared) break;
    }
    return best;
  }
}

/** 読む人の、人によって違いうる読み方。 */
export type TsumeReversiReadingStyle = {
  /** 一目の手を選ぶとき、ほかが同じなら多く返す手を選ぶか。 */
  comparesFlips: boolean;
  visibleLoss: VisibleLoss;
  /** 打った後に備える、白の打ち返し。 */
  replies: TsumeReversiConsideredReplies;
};

/** この手数まで読んでも解けなければ、それ以上は測らない。 */
const MEASURED_DEPTH_LIMIT = 5;

/** `MEASURED_DEPTH_LIMIT` まで読んでも解けない問題の、読みの長さとする値。 */
export const TSUME_REVERSI_BEYOND_MEASURED_DEPTH = MEASURED_DEPTH_LIMIT + 1;

/**
 * 解くのに要る、いちばん短い読みの長さ。黒の手で数える。
 * その長さまで読み、全部黒にできると分かる手があればそれを、無ければ目で分かる負けになる手を外した残りから一目の手を
 * 選ぶ人が、同じ良さの手のどれを選んでも、白がどう打ち返しても解ける長さを返す。
 */
export function measureTsumeReversiReadingDepth(
  tree: TsumeReversiReadingTree,
  start: TsumeReversiReadingPosition,
  { comparesFlips, visibleLoss, replies }: TsumeReversiReadingStyle,
): number {
  const lookahead = new TsumeReversiLookahead(tree, visibleLoss);
  const scoreAtGlance = createGlanceScorer(tree, { comparesFlips });

  function solvesAlways(depth: number): boolean {
    const known = new Map<TsumeReversiReadingPosition, boolean>();

    function solves(position: TsumeReversiReadingPosition): boolean {
      let solved = known.get(position);
      if (solved === undefined) {
        solved = listChosenMoves(position).every(
          ({ isRight, next }) =>
            isRight &&
            tree
              .listNextBlackTurns(next, replies)
              .every((turn) => turn !== null && solves(turn)),
        );
        known.set(position, solved);
      }
      return solved;
    }

    function listChosenMoves(position: TsumeReversiReadingPosition) {
      const read = tree.judgeBlackMoves(position).map((judged) => ({
        ...judged,
        outlook: lookahead.lookWithWhiteToMove(judged.next, depth - 1),
      }));
      const best = Math.max(...read.map(({ outlook }) => outlook));
      const remaining = read.filter(({ outlook }) => outlook === best);
      return best === outlooks.cleared
        ? remaining
        : pickBestLookingMoves(remaining, scoreAtGlance);
    }

    return solves(start);
  }

  for (let depth = 1; depth <= MEASURED_DEPTH_LIMIT; depth += 1) {
    if (solvesAlways(depth)) return depth;
  }
  return TSUME_REVERSI_BEYOND_MEASURED_DEPTH;
}

/** 一目の手に頼らず、はずれの手を全部外すか、正しい手を1つ見つけるまでに読む、盤の数。 */
function countPositionsToRuleOut(
  tree: TsumeReversiReadingTree,
  position: TsumeReversiReadingPosition,
): number {
  const lookahead = new TsumeReversiLookahead(tree, "corners");
  const judged = tree.judgeBlackMoves(position);
  const wrong = judged.filter(({ isRight }) => !isRight);
  const right = judged.filter(({ isRight }) => isRight);
  for (let depth = 0; wrong.length > 0; depth += 1) {
    const rulesOutWrong = wrong.every(
      ({ next }) =>
        lookahead.lookWithWhiteToMove(next, depth) === outlooks.lost,
    );
    if (
      rulesOutWrong ||
      right.some(
        ({ next }) =>
          lookahead.lookWithWhiteToMove(next, depth) === outlooks.cleared,
      )
    ) {
      break;
    }
  }
  return lookahead.readPositionCount;
}

/** 全部黒にするまでの黒の手がいちばん少ない、正しい手。同じなら、マスの番号の小さい手。 */
export function findShortestRightMove(
  tree: TsumeReversiReadingTree,
  position: TsumeReversiReadingPosition,
) {
  return tree
    .judgeBlackMoves(position)
    .filter(({ isRight }) => isRight)
    .reduce((shortest, judged) =>
      judged.blackTurnCountAfter < shortest.blackTurnCountAfter
        ? judged
        : shortest,
    );
}

/**
 * いちばん短い正しい手とアプリの白で進めた1本の手順の中で、いちばん重い場面の、はずれを外すまでに読む盤の数。
 * 正しい手を調べる順で、少し変わる。
 */
export function countHeaviestTsumeReversiReading(
  tree: TsumeReversiReadingTree,
  start: TsumeReversiReadingPosition,
): number {
  let heaviest = 0;
  for (
    let position: TsumeReversiReadingPosition | null | undefined = start;
    position;
    position = tree.listNextBlackTurns(
      findShortestRightMove(tree, position).next,
      "app",
    )[0]
  ) {
    heaviest = Math.max(heaviest, countPositionsToRuleOut(tree, position));
  }
  return heaviest;
}
