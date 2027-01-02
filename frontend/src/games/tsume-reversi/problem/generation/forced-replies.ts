import type {
  TsumeReversiReadingMove,
  TsumeReversiReadingPosition,
  TsumeReversiReadingTree,
} from "@/games/tsume-reversi/problem/generation/reading-tree";

/** 白の打つ場面のうち、数えるもの。 */
type ReplyCounter = (replies: readonly TsumeReversiReadingMove[]) => boolean;

/** 黒がいちばん少なく済む正しい手を選び、白がいちばん多くなるように打つときの、`counts` に当たる白の番の回数。 */
function countUnavoidable(
  tree: TsumeReversiReadingTree,
  start: TsumeReversiReadingPosition,
  counts: ReplyCounter,
): number {
  const known = new Map<TsumeReversiReadingPosition, number>();

  function countFromBlack(position: TsumeReversiReadingPosition): number {
    let count = known.get(position);
    if (count === undefined) {
      count = Math.min(
        ...tree
          .judgeBlackMoves(position)
          .filter(({ isRight }) => isRight)
          .map(({ next }) => countFromWhite(next)),
      );
      known.set(position, count);
    }
    return count;
  }

  function countFromWhite(position: TsumeReversiReadingPosition): number {
    if (position.isAllBlack) return 0;
    const replies = tree.listMoves(position, "white");
    if (replies.length === 0) return countFromBlack(position);
    const following = replies.map(({ next }) =>
      tree.canMove(next, "black") ? countFromBlack(next) : countFromWhite(next),
    );
    return Number(counts(replies)) + Math.max(...following);
  }

  return countFromBlack(start);
}

/** 白がどこへ打っても正しい黒の次の手が、1つも無いか。 */
function splitsAnswer(
  tree: TsumeReversiReadingTree,
  replies: readonly TsumeReversiReadingMove[],
): boolean {
  const answers = replies
    .filter(({ next }) => tree.canMove(next, "black"))
    .map(
      ({ next }) =>
        new Set(
          tree
            .judgeBlackMoves(next)
            .filter(({ isRight }) => isRight)
            .map(({ move }) => move.cellIndex),
        ),
    );
  return (
    replies.length > 1 &&
    answers.length > 0 &&
    answers.reduce((common, cells) => common.intersection(cells)).size === 0
  );
}

export type TsumeReversiForcedReplies = {
  /** 白が打つ回数。 */
  replyCount: number;
  /** 白が2か所以上から選べる回数。 */
  choiceCount: number;
  /** 白がどこへ打つかで、黒の次の正しい手が変わる回数。 */
  splitCount: number;
};

/** 黒が避けられない白の打ち返しを、種類ごとに数える。種類ごとに、黒はその回数がいちばん少なく済む手を選ぶ。 */
export function countTsumeReversiForcedReplies(
  tree: TsumeReversiReadingTree,
  start: TsumeReversiReadingPosition,
): TsumeReversiForcedReplies {
  return {
    replyCount: countUnavoidable(tree, start, () => true),
    choiceCount: countUnavoidable(tree, start, ({ length }) => length > 1),
    splitCount: countUnavoidable(tree, start, (replies) =>
      splitsAnswer(tree, replies),
    ),
  };
}
