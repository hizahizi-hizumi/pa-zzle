import { countTsumeReversiForcedReplies } from "@/games/tsume-reversi/problem/generation/forced-replies";
import {
  createGlanceScorer,
  pickBestLookingMoves,
} from "@/games/tsume-reversi/problem/generation/glance";
import {
  type TsumeReversiReadingPosition,
  TsumeReversiReadingTree,
} from "@/games/tsume-reversi/problem/generation/reading-tree";
import type { TsumeReversiSolvingWork } from "@/games/tsume-reversi/problem/problem";
import type { TsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board";

type PositionCounter = (position: TsumeReversiReadingPosition) => number;

function rememberCounts(count: PositionCounter): PositionCounter {
  const known = new Map<TsumeReversiReadingPosition, number>();
  return (position) => {
    let value = known.get(position);
    if (value === undefined) {
      value = count(position);
      known.set(position, value);
    }
    return value;
  };
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/**
 * 一目で良く見える手から順に読み、全部黒にできると言い切れるまでに、頭の中で打ってみる黒の手の数。
 * - はずれの手は、白の打ち返しのうち、だめだといちばん早く分かるものを見つけて捨てる。角に白が残れば、その先は読まない。
 * - 正しい手は、白の打ち返しの全部に、終わりまで同じ読み方をする。
 * - 同じ良さに見える手は、はずれを全部捨て、いちばん少なく読める正しい手へ進む。調べる順に依らないので、盤の向きを変えても同じ
 *   数になる。
 */
function countReadMoves(
  tree: TsumeReversiReadingTree,
  start: TsumeReversiReadingPosition,
): number {
  const scoreAtGlance = createGlanceScorer(tree, { comparesFlips: true });

  const countToRejectWithBlackToMove = rememberCounts((position) => {
    if (position.hasWhiteCorner) return 0;
    const moves = tree.listMoves(position, "black");
    return moves.length === 0
      ? countToRejectReplies(position)
      : sum(moves.map(({ next }) => countToRejectMove(next)));
  });

  function countToRejectReplies(position: TsumeReversiReadingPosition): number {
    const replies = tree.listMoves(position, "white");
    if (replies.length === 0) {
      return tree.canMove(position, "black")
        ? countToRejectWithBlackToMove(position)
        : 0;
    }
    return Math.min(
      ...replies
        .filter(({ next }) => !tree.search.canBlackClear(next.board, "black"))
        .map(({ next }) => countToRejectWithBlackToMove(next)),
    );
  }

  function countToRejectMove(next: TsumeReversiReadingPosition): number {
    return 1 + (next.hasWhiteCorner ? 0 : countToRejectReplies(next));
  }

  const countToSolve = rememberCounts((position) => {
    let remaining = tree.judgeBlackMoves(position);
    let rejectedCount = 0;
    while (true) {
      const tried = pickBestLookingMoves(remaining, scoreAtGlance);
      const right = tried.filter(({ isRight }) => isRight);
      rejectedCount += sum(
        tried
          .filter(({ isRight }) => !isRight)
          .map(({ next }) => countToRejectMove(next)),
      );
      if (right.length > 0) {
        return rejectedCount + Math.min(...right.map(countToConfirmMove));
      }
      remaining = remaining.filter((move) => !tried.includes(move));
    }
  });

  function countToConfirmMove({
    next,
  }: {
    next: TsumeReversiReadingPosition;
  }): number {
    const turns = tree
      .listNextBlackTurns(next, "every")
      .filter((turn) => turn !== null);
    return 1 + sum(turns.map(countToSolve));
  }

  return countToSolve(start);
}

/** 全部黒にできる盤の、基準時間を決める量を測る。盤の向きを変えても同じ値になる。 */
export function measureTsumeReversiSolvingWork(
  board: TsumeReversiBoard,
): TsumeReversiSolvingWork {
  const tree = new TsumeReversiReadingTree();
  const start = tree.getPosition(board);
  return {
    blackTurnCount: tree.search.countBlackTurns(board, "black"),
    whiteReplyCount: countTsumeReversiForcedReplies(tree, start).replyCount,
    readMoveCount: countReadMoves(tree, start),
  };
}
