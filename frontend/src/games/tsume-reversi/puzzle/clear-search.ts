import {
  getTsumeReversiOccupiedCells,
  hasTsumeReversiCornerStone,
  isTsumeReversiCorner,
  type TsumeReversiBoard,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import {
  countTsumeReversiCells,
  toTsumeReversiCellSetKey,
} from "@/games/tsume-reversi/puzzle/cell-set";
import {
  applyTsumeReversiMove,
  canTsumeReversiSideMove,
  isTsumeReversiAllBlack,
  listTsumeReversiMoves,
  type TsumeReversiMove,
} from "@/games/tsume-reversi/puzzle/rules";

const UNCLEARABLE = Number.POSITIVE_INFINITY;

type RankedReply = { takesCorner: boolean; flippedCount: number };

function compareReplies(left: RankedReply, right: RankedReply): number {
  return (
    Number(right.takesCorner) - Number(left.takesCorner) ||
    right.flippedCount - left.flippedCount
  );
}

/** 白がどう打ち返しても全部黒にできるかを、終わりまで読む。読んだ盤は1つの探索器の中で覚え、もう一度聞かれたら読み直さない。 */
export class TsumeReversiClearSearch {
  /** 黒番の盤の答え。石のあるマス、黒のマスの順に引く。 */
  readonly #blackTurnCounts = new Map<number, Map<number, number>>();

  /** 読んだ、黒番の盤の数。 */
  get readBoardCount(): number {
    let count = 0;
    for (const knownByBlack of this.#blackTurnCounts.values()) {
      count += knownByBlack.size;
    }
    return count;
  }

  canBlackClear(board: TsumeReversiBoard, sideToMove: TsumeReversiSide) {
    return this.countBlackTurns(board, sideToMove) < UNCLEARABLE;
  }

  /** 白がいちばん長く粘るときに、全部黒にするまでに黒が打つ、最も少ない回数。全部黒にできなければ無限大。 */
  countBlackTurns(
    board: TsumeReversiBoard,
    sideToMove: TsumeReversiSide,
  ): number {
    if (isTsumeReversiAllBlack(board)) return 0;
    // 角の石は両側からはさめないので、二度と黒にならない。
    if (hasTsumeReversiCornerStone(board, "white")) return UNCLEARABLE;
    return sideToMove === "black"
      ? this.#countWithBlackToMove(board)
      : this.#countWithWhiteToMove(board);
  }

  /**
   * 白がいちばん打ちたい手。全部黒にされない手、角、長く粘る手、多く返す手の順に選ぶ。同じ強さの手は、マスの番号の
   * 小さい順に全部返す。
   */
  listBestWhiteReplies(board: TsumeReversiBoard): TsumeReversiMove[] {
    const replies = listTsumeReversiMoves(board, "white").map((move) => ({
      move,
      takesCorner: isTsumeReversiCorner(move.cellIndex),
      flippedCount: countTsumeReversiCells(move.flipped),
      blackTurnCount: this.countBlackTurns(
        applyTsumeReversiMove(board, "white", move),
        "black",
      ),
    }));
    // 全部黒にされない手の回数は無限大で、角の手は必ずその中に入るので、先に回数だけで絞ってよい。
    const longest = Math.max(
      ...replies.map(({ blackTurnCount }) => blackTurnCount),
    );
    const ranked = replies
      .filter(({ blackTurnCount }) => blackTurnCount === longest)
      .sort(compareReplies);
    return ranked
      .filter((reply) => compareReplies(ranked[0]!, reply) === 0)
      .map(({ move }) => move);
  }

  /** 白が打つ手。白が打てなければ null。 */
  findWhiteReply(board: TsumeReversiBoard): TsumeReversiMove | null {
    return this.listBestWhiteReplies(board)[0] ?? null;
  }

  #countWithBlackToMove(board: TsumeReversiBoard): number {
    const occupiedKey = toTsumeReversiCellSetKey(
      getTsumeReversiOccupiedCells(board),
    );
    const blackKey = toTsumeReversiCellSetKey(board.black);
    let knownByBlack = this.#blackTurnCounts.get(occupiedKey);
    if (knownByBlack === undefined) {
      knownByBlack = new Map();
      this.#blackTurnCounts.set(occupiedKey, knownByBlack);
    }
    const known = knownByBlack.get(blackKey);
    if (known !== undefined) return known;

    const moves = listTsumeReversiMoves(board, "black");
    let fewest = UNCLEARABLE;
    for (const move of moves) {
      const after = applyTsumeReversiMove(board, "black", move);
      fewest = Math.min(fewest, this.countBlackTurns(after, "white") + 1);
    }
    if (moves.length === 0 && canTsumeReversiSideMove(board, "white")) {
      fewest = this.#countWithWhiteToMove(board);
    }
    knownByBlack.set(blackKey, fewest);
    return fewest;
  }

  #countWithWhiteToMove(board: TsumeReversiBoard): number {
    const moves = listTsumeReversiMoves(board, "white");
    if (moves.length === 0) {
      return canTsumeReversiSideMove(board, "black")
        ? this.#countWithBlackToMove(board)
        : UNCLEARABLE;
    }
    if (moves.some(({ cellIndex }) => isTsumeReversiCorner(cellIndex))) {
      return UNCLEARABLE;
    }
    let longest = 0;
    for (const move of moves) {
      const after = applyTsumeReversiMove(board, "white", move);
      longest = Math.max(longest, this.countBlackTurns(after, "black"));
      if (longest === UNCLEARABLE) break;
    }
    return longest;
  }
}
