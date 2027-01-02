import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  getOpponentTsumeReversiSide,
  getTsumeReversiStone,
  type TsumeReversiBoard,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import {
  formatTsumeReversiBoard,
  parseTsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board-notation";
import { listTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";
import {
  applyTsumeReversiMove,
  findTsumeReversiMove,
  getNextTsumeReversiSide,
  isTsumeReversiAllBlack,
  listTsumeReversiMoves,
} from "@/games/tsume-reversi/puzzle/rules";

/** 中央の空きから見て、8方向のすべてに1つ以上の白と、その先の黒がある。 */
const surrounded = parseTsumeReversiBoard(
  "B.B.B./.WWW../BW.WWB/.WWW../B.W.W./..B..B",
);

describe("findTsumeReversiMove", () => {
  test("8方向のすべてで、はさんだ石を変わる石として返すこと", () => {
    const move = findTsumeReversiMove(surrounded, "black", 14);

    expect(move?.cellIndex).toBe(14);
    expect(listTsumeReversiCells(move!.flipped)).toEqual([
      7, 8, 9, 13, 15, 16, 19, 20, 21, 26, 28,
    ]);
  });

  const rejectedCases = [
    ["隣に相手の石が無い", "BW..../....../....../....../....../......", 5],
    ["相手の石の先が空き", "..W.../....../....../....../....../......", 1],
    ["相手の石の先が盤の端", "....../....../....../.BW.../....../WW....", 32],
    ["隣が自分の石", "BB..../....../....../....../....../......", 2],
    [
      "盤の端をまたがないと、はさめない",
      "....WW/B...../....../....../....../......",
      3,
    ],
    ["石がある", "BWB.../....../....../....../....../......", 1],
    ["盤の外", "BW..../....../....../....../....../......", 36],
  ] as const;

  test.each(rejectedCases)(
    "%sマスには、黒を置けないこと",
    (_, notation, cellIndex) => {
      const move = findTsumeReversiMove(
        parseTsumeReversiBoard(notation),
        "black",
        cellIndex,
      );

      expect(move).toBeNull();
    },
  );
});

describe("listTsumeReversiMoves", () => {
  const board = parseTsumeReversiBoard(
    "....../....../..WB../..BW../....../......",
  );
  const cases = [
    ["black", [8, 13, 22, 27]],
    ["white", [9, 16, 19, 26]],
  ] as const;

  test.each(cases)(
    "始めの4つの石の盤で、%s が置けるマスを番号の小さい順に返すこと",
    (side, expected) => {
      const moves = listTsumeReversiMoves(board, side);

      expect(moves.map(({ cellIndex }) => cellIndex)).toEqual(expected);
    },
  );
});

describe("applyTsumeReversiMove", () => {
  type PlayedMove = {
    before: TsumeReversiBoard;
    after: TsumeReversiBoard;
    side: TsumeReversiSide;
    cellIndex: number;
    flippedCells: number[];
  };

  function playRandomGame(seed: string): PlayedMove[] {
    const random = createProblemSeededRandom(seed);
    const played: PlayedMove[] = [];
    let board = parseTsumeReversiBoard(
      "....../....../..WB../..BW../....../......",
    );
    let side: TsumeReversiSide | null = "black";
    while (side !== null) {
      const move = pickProblemValue(listTsumeReversiMoves(board, side), random);
      const after = applyTsumeReversiMove(board, side, move);
      played.push({
        before: board,
        after,
        side,
        cellIndex: move.cellIndex,
        flippedCells: listTsumeReversiCells(move.flipped),
      });
      board = after;
      side = getNextTsumeReversiSide(board, side);
    }
    return played;
  }

  const whiteTurnBoard = parseTsumeReversiBoard(
    "....../....../....../WBB.../....../......",
  );
  const whiteMove = findTsumeReversiMove(whiteTurnBoard, "white", 21)!;
  const playedMoves = ["a", "b", "c"].flatMap(playRandomGame);

  test("置いたマスと変わる石だけが、置いた側の色になること", () => {
    const unexpected = playedMoves.filter(
      ({ before, after, side, cellIndex, flippedCells }) =>
        Array.from({ length: 36 }, (_, index) => index).some((index) => {
          const expected =
            index === cellIndex || flippedCells.includes(index)
              ? side
              : getTsumeReversiStone(before, index);
          return getTsumeReversiStone(after, index) !== expected;
        }),
    );

    expect(unexpected).toEqual([]);
  });

  test("変わる石が、どれも打つ前は相手の石であること", () => {
    const ownStones = playedMoves.filter(({ before, side, flippedCells }) =>
      flippedCells.some(
        (cellIndex) =>
          getTsumeReversiStone(before, cellIndex) !==
          getOpponentTsumeReversiSide(side),
      ),
    );

    expect(ownStones).toEqual([]);
  });

  test("白が打つと、はさんだ黒を白に変えること", () => {
    const after = applyTsumeReversiMove(whiteTurnBoard, "white", whiteMove);

    expect(formatTsumeReversiBoard(after)).toBe(
      "....../....../....../WWWW../....../......",
    );
  });
});

describe("getNextTsumeReversiSide", () => {
  const cases = [
    [
      "相手が打てれば、相手の番にする",
      "....../....../..BBB./..BW../....../......",
      "white",
    ],
    [
      "相手だけが打てなければ、同じ側が続ける",
      "BBBBBB/BBBBB./BBBBBB/BBBBB./BBBBWW/.BBB.B",
      "black",
    ],
    [
      "どちらも打てなければ、どちらの番でもない",
      "W...../....../....../....../....../.....B",
      null,
    ],
  ] as const;

  test.each(cases)("黒が打った後に、%sこと", (_, notation, expected) => {
    const side = getNextTsumeReversiSide(
      parseTsumeReversiBoard(notation),
      "black",
    );

    expect(side).toBe(expected);
  });
});

describe("isTsumeReversiAllBlack", () => {
  const cases = [
    [
      "空きが残っていても、白が無ければ全部黒だ",
      "BBB.../....../....../....../....../......",
      true,
    ],
    [
      "白が1つでもあれば、全部黒でない",
      "BBBBBB/BBBBBB/BBBBBB/BBBBBB/BBBBBB/BBBBBW",
      false,
    ],
  ] as const;

  test.each(cases)("%sとみなすこと", (_, notation, expected) => {
    const allBlack = isTsumeReversiAllBlack(parseTsumeReversiBoard(notation));

    expect(allBlack).toBe(expected);
  });
});
