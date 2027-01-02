import { hasLostTsumeReversiEdge } from "@/games/tsume-reversi/problem/generation/edge-loss";
import {
  getTsumeReversiCellPosition,
  getTsumeReversiOccupiedCells,
  hasTsumeReversiCornerStone,
  TSUME_REVERSI_BOARD_SIZE,
  TSUME_REVERSI_CELL_COUNT,
  type TsumeReversiBoard,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import {
  createTsumeReversiCellSet,
  isEmptyTsumeReversiCellSet,
  listTsumeReversiCells,
  subtractTsumeReversiCellSet,
  type TsumeReversiCellSet,
  toTsumeReversiCellSetKey,
} from "@/games/tsume-reversi/puzzle/cell-set";
import { TsumeReversiClearSearch } from "@/games/tsume-reversi/puzzle/clear-search";
import {
  applyTsumeReversiMove,
  isTsumeReversiAllBlack,
  listTsumeReversiMoves,
  type TsumeReversiMove,
} from "@/games/tsume-reversi/puzzle/rules";

/** 盤ごとに1つだけ作る。同じ盤は同じ物になるので、読んだ結果を引く鍵に使える。 */
export type TsumeReversiReadingPosition = {
  readonly board: TsumeReversiBoard;
  readonly isAllBlack: boolean;
  /** 角の石は両側からはさめないので、白があれば全部黒にはできない。 */
  readonly hasWhiteCorner: boolean;
};

export type TsumeReversiReadingMove = {
  move: TsumeReversiMove;
  next: TsumeReversiReadingPosition;
};

export type TsumeReversiJudgedMove = TsumeReversiReadingMove & {
  /** 打った後も、白がどう打ち返しても全部黒にできるか。 */
  isRight: boolean;
  /** この手の後に、全部黒にするまでに黒が打つ回数。 */
  blackTurnCountAfter: number;
};

/** 白の打ち返しのうち、どれを考えるか。`best` はアプリの白が選ぶ強さの手を全部、`app` はアプリが打つ1手。 */
export type TsumeReversiConsideredReplies = "every" | "best" | "app";

const allCells = createTsumeReversiCellSet(
  Array.from({ length: TSUME_REVERSI_CELL_COUNT }, (_, cellIndex) => cellIndex),
);

/** マスごとの、そのマスを通る横・縦・斜め2本の、盤の端から端までのマス。 */
const linesByCell: readonly (readonly TsumeReversiCellSet[])[] = Array.from(
  { length: TSUME_REVERSI_CELL_COUNT },
  (_, cellIndex) => {
    const { row, column } = getTsumeReversiCellPosition(cellIndex);
    const isOnLine: ((otherRow: number, otherColumn: number) => boolean)[] = [
      (otherRow) => otherRow === row,
      (_, otherColumn) => otherColumn === column,
      (otherRow, otherColumn) => otherRow - otherColumn === row - column,
      (otherRow, otherColumn) => otherRow + otherColumn === row + column,
    ];
    return isOnLine.map((matches) =>
      createTsumeReversiCellSet(
        listTsumeReversiCells(allCells).filter((other) =>
          matches(
            Math.floor(other / TSUME_REVERSI_BOARD_SIZE),
            other % TSUME_REVERSI_BOARD_SIZE,
          ),
        ),
      ),
    );
  },
);

/** 1問を、打つ手ごとに枝分かれさせて読むための、盤と手の控え。 */
export class TsumeReversiReadingTree {
  readonly search = new TsumeReversiClearSearch();
  readonly #positions = new Map<
    number,
    Map<number, TsumeReversiReadingPosition>
  >();
  readonly #moves = {
    black: new Map<TsumeReversiReadingPosition, TsumeReversiReadingMove[]>(),
    white: new Map<TsumeReversiReadingPosition, TsumeReversiReadingMove[]>(),
  } satisfies Record<TsumeReversiSide, unknown>;
  readonly #judgedMoves = new Map<
    TsumeReversiReadingPosition,
    TsumeReversiJudgedMove[]
  >();
  readonly #fixedWhites = new Map<TsumeReversiReadingPosition, boolean>();
  readonly #lostEdges = new Map<TsumeReversiReadingPosition, boolean>();

  getPosition(board: TsumeReversiBoard): TsumeReversiReadingPosition {
    const blackKey = toTsumeReversiCellSetKey(board.black);
    const whiteKey = toTsumeReversiCellSetKey(board.white);
    let byWhite = this.#positions.get(blackKey);
    if (byWhite === undefined) {
      byWhite = new Map();
      this.#positions.set(blackKey, byWhite);
    }
    let position = byWhite.get(whiteKey);
    if (position === undefined) {
      position = {
        board,
        isAllBlack: isTsumeReversiAllBlack(board),
        hasWhiteCorner: hasTsumeReversiCornerStone(board, "white"),
      };
      byWhite.set(whiteKey, position);
    }
    return position;
  }

  /** マスの番号の小さい順。 */
  listMoves(
    position: TsumeReversiReadingPosition,
    side: TsumeReversiSide,
  ): readonly TsumeReversiReadingMove[] {
    let moves = this.#moves[side].get(position);
    if (moves === undefined) {
      moves = listTsumeReversiMoves(position.board, side).map((move) => ({
        move,
        next: this.getPosition(
          applyTsumeReversiMove(position.board, side, move),
        ),
      }));
      this.#moves[side].set(position, moves);
    }
    return moves;
  }

  canMove(
    position: TsumeReversiReadingPosition,
    side: TsumeReversiSide,
  ): boolean {
    return this.listMoves(position, side).length > 0;
  }

  /** 黒の手を、全部黒にできるかを終わりまで読んだ答えと合わせて返す。 */
  judgeBlackMoves(
    position: TsumeReversiReadingPosition,
  ): readonly TsumeReversiJudgedMove[] {
    let judged = this.#judgedMoves.get(position);
    if (judged === undefined) {
      judged = this.listMoves(position, "black").map(({ move, next }) => {
        const blackTurnCountAfter = this.search.countBlackTurns(
          next.board,
          "white",
        );
        return {
          move,
          next,
          blackTurnCountAfter,
          isRight: Number.isFinite(blackTurnCountAfter),
        };
      });
      this.#judgedMoves.set(position, judged);
    }
    return judged;
  }

  listWhiteReplies(
    position: TsumeReversiReadingPosition,
    replies: TsumeReversiConsideredReplies,
  ): readonly TsumeReversiReadingMove[] {
    const moves = this.listMoves(position, "white");
    if (replies === "every" || moves.length === 0) return moves;
    const best = this.search
      .listBestWhiteReplies(position.board)
      .slice(0, replies === "app" ? 1 : undefined);
    return moves.filter(({ move }) =>
      best.some(({ cellIndex }) => cellIndex === move.cellIndex),
    );
  }

  /**
   * 黒が打った後の盤から、次に黒が打つ盤を全部返す。白が続けて打つときは、その先まで進める。
   * 全部黒になっていれば空。白が残ったまま、どちらも打てなくなる進み方は null。
   */
  listNextBlackTurns(
    position: TsumeReversiReadingPosition,
    replies: TsumeReversiConsideredReplies,
  ): (TsumeReversiReadingPosition | null)[] {
    if (position.isAllBlack) return [];
    const replyMoves = this.listWhiteReplies(position, replies);
    if (replyMoves.length === 0) {
      return [this.canMove(position, "black") ? position : null];
    }
    return replyMoves.flatMap(({ next }) =>
      this.canMove(next, "black")
        ? [next]
        : this.listNextBlackTurns(next, replies),
    );
  }

  /** 角の白か、通る4本の線が全部埋まった白があるか。どちらも、二度と黒にならない。 */
  hasFixedWhite(position: TsumeReversiReadingPosition): boolean {
    if (position.hasWhiteCorner) return true;
    let hasFixed = this.#fixedWhites.get(position);
    if (hasFixed === undefined) {
      const occupied = getTsumeReversiOccupiedCells(position.board);
      hasFixed = listTsumeReversiCells(position.board.white).some((cellIndex) =>
        linesByCell[cellIndex]!.every((line) =>
          isEmptyTsumeReversiCellSet(
            subtractTsumeReversiCellSet(line, occupied),
          ),
        ),
      );
      this.#fixedWhites.set(position, hasFixed);
    }
    return hasFixed;
  }

  /** もう黒にならない白のある辺があるか。角の白も、その辺の白に含む。 */
  hasLostEdge(position: TsumeReversiReadingPosition): boolean {
    let hasLost = this.#lostEdges.get(position);
    if (hasLost === undefined) {
      hasLost = hasLostTsumeReversiEdge(position.board);
      this.#lostEdges.set(position, hasLost);
    }
    return hasLost;
  }
}
