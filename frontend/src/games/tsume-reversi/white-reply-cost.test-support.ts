import type { TsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board";
import { formatTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";
import { listTsumeReversiMoves } from "@/games/tsume-reversi/puzzle/rules";
import { getTsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";
import {
  placeTsumeReversiUntimedStone,
  playTsumeReversiUntimedWhiteMove,
  startTsumeReversiUntimedPlay,
  type TsumeReversiUntimedPlay,
} from "@/games/tsume-reversi/session/untimed-play";

/**
 * 白は終わりまで読んで置く所を決めるので、空きの多い盤では画面が固まる。本番の問題で白が読む盤は千数百までなので、
 * 固定の盤もそれと同じ程度に収める。
 */
export const READ_BOARD_LIMIT = 2000;

/** 黒をどう置いていっても、白が1手を決めるまでに読む盤の、いちばん多い数。上限を超えたら、そこでやめる。 */
export function findMostReadBoardCount(
  initialBoard: TsumeReversiBoard,
): number {
  const visited = new Set<string>();
  let most = 0;
  function visit(play: TsumeReversiUntimedPlay): void {
    const board = play.session.puzzleState;
    const phase = getTsumeReversiSessionPhase(play.session);
    const key = `${phase}:${formatTsumeReversiBoard(board)}`;
    if (most > READ_BOARD_LIMIT || visited.has(key)) return;
    visited.add(key);
    if (phase === "white") {
      const search = new TsumeReversiClearSearch();
      search.findWhiteReply(board);
      most = Math.max(most, search.readBoardCount);
      visit(playTsumeReversiUntimedWhiteMove(play));
    } else if (phase === "black") {
      for (const { cellIndex } of listTsumeReversiMoves(board, "black")) {
        visit(placeTsumeReversiUntimedStone(play, cellIndex));
      }
    }
  }
  visit(startTsumeReversiUntimedPlay(initialBoard));
  return most;
}
