import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  getOpponentTsumeReversiSide,
  isTsumeReversiCorner,
  TSUME_REVERSI_BOARD_SIZE,
  type TsumeReversiBoard,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import {
  countTsumeReversiCells,
  createTsumeReversiCellSet,
  isEmptyTsumeReversiCellSet,
} from "@/games/tsume-reversi/puzzle/cell-set";
import {
  applyTsumeReversiMove,
  listTsumeReversiMoves,
  type TsumeReversiMove,
} from "@/games/tsume-reversi/puzzle/rules";

type MoveFilter = (
  board: TsumeReversiBoard,
  side: TsumeReversiSide,
  moves: readonly TsumeReversiMove[],
) => readonly TsumeReversiMove[];

function keepHighest(
  moves: readonly TsumeReversiMove[],
  score: (move: TsumeReversiMove) => number,
): readonly TsumeReversiMove[] {
  const scores = moves.map(score);
  const highest = Math.max(...scores);
  return moves.filter((_, index) => scores[index] === highest);
}

const keepAny: MoveFilter = (_board, _side, moves) => moves;

const keepMostFlips: MoveFilter = (_board, _side, moves) =>
  keepHighest(moves, ({ flipped }) => countTsumeReversiCells(flipped));

const keepFewestFlips: MoveFilter = (_board, _side, moves) =>
  keepHighest(moves, ({ flipped }) => -countTsumeReversiCells(flipped));

const keepFewestReplies: MoveFilter = (board, side, moves) =>
  keepHighest(
    moves,
    (move) =>
      -listTsumeReversiMoves(
        applyTsumeReversiMove(board, side, move),
        getOpponentTsumeReversiSide(side),
      ).length,
  );

const avoidCorners: MoveFilter = (_board, _side, moves) => {
  const others = moves.filter(
    ({ cellIndex }) => !isTsumeReversiCorner(cellIndex),
  );
  return others.length > 0 ? others : moves;
};

type PlayingHabit = {
  filter: MoveFilter;
  /** `filter` で絞る割合。残りは、打てる所のどこへでも打つ。 */
  rate: number;
};

type PlayingStyle = {
  /** 対局の乱数の種になる。変えると、同じ番号から別の対局ができる。 */
  seedName: string;
} & Record<TsumeReversiSide, PlayingHabit>;

const anywhere = { filter: keepAny, rate: 0 } as const;

/** 黒が多く残る終盤になるよう、黒に偏らせた打ち方を混ぜる。 */
const playingStyles = [
  { seedName: "乱数", black: anywhere, white: anywhere },
  {
    seedName: "黒が半分は多く返す",
    black: { filter: keepMostFlips, rate: 0.5 },
    white: anywhere,
  },
  {
    seedName: "黒が白の打つ所を減らす",
    black: { filter: keepFewestReplies, rate: 0.7 },
    white: anywhere,
  },
  {
    seedName: "黒が減らし、白が角を避ける",
    black: { filter: keepFewestReplies, rate: 0.7 },
    white: { filter: avoidCorners, rate: 0.9 },
  },
  {
    seedName: "黒が減らし、白が少なく返す",
    black: { filter: keepFewestReplies, rate: 0.7 },
    white: { filter: keepFewestFlips, rate: 0.7 },
  },
  {
    seedName: "黒が多く返し、白が角を避ける",
    black: { filter: keepMostFlips, rate: 0.7 },
    white: { filter: avoidCorners, rate: 0.9 },
  },
] as const satisfies readonly PlayingStyle[];

export const TSUME_REVERSI_PLAYING_STYLE_COUNT = playingStyles.length;

const center = TSUME_REVERSI_BOARD_SIZE / 2;

function getCenterCell(row: number, column: number): number {
  return (center - 1 + row) * TSUME_REVERSI_BOARD_SIZE + center - 1 + column;
}

const openingBoard: TsumeReversiBoard = {
  black: createTsumeReversiCellSet([getCenterCell(0, 1), getCenterCell(1, 0)]),
  white: createTsumeReversiCellSet([getCenterCell(0, 0), getCenterCell(1, 1)]),
};

/** `gameIndex` 番の対局を最後まで打ち、黒番の盤を打った順に返す。どちらかの石が無くなっても終わる。 */
export function playTsumeReversiGame(gameIndex: number): TsumeReversiBoard[] {
  const style = playingStyles[gameIndex % playingStyles.length]!;
  const random = createProblemSeededRandom(
    `${TSUME_REVERSI_BOARD_SIZE}:${style.seedName}:${gameIndex}`,
  );
  const blackTurns: TsumeReversiBoard[] = [];
  let board = openingBoard;
  let side: TsumeReversiSide = "black";
  let passCount = 0;
  while (
    passCount < 2 &&
    !isEmptyTsumeReversiCellSet(board.black) &&
    !isEmptyTsumeReversiCellSet(board.white)
  ) {
    const moves = listTsumeReversiMoves(board, side);
    if (moves.length === 0) {
      passCount += 1;
    } else {
      passCount = 0;
      if (side === "black") blackTurns.push(board);
      const { filter, rate } = style[side];
      const considered = random() < rate ? filter(board, side, moves) : moves;
      board = applyTsumeReversiMove(
        board,
        side,
        pickProblemValue(considered, random),
      );
    }
    side = getOpponentTsumeReversiSide(side);
  }
  return blackTurns;
}
