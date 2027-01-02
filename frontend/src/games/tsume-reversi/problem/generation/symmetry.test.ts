import {
  listTsumeReversiOrientations,
  measureTsumeReversiDifference,
} from "@/games/tsume-reversi/problem/generation/symmetry";
import {
  formatTsumeReversiBoard,
  parseTsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board-notation";

const board = parseTsumeReversiBoard(
  "BW..../....../....../....../....../......",
);

describe("listTsumeReversiOrientations", () => {
  test("元の盤を先頭に、回転と裏返しの8通りを返すこと", () => {
    const orientations = listTsumeReversiOrientations(board).map(
      formatTsumeReversiBoard,
    );

    expect(orientations[0]).toBe(formatTsumeReversiBoard(board));
    expect(orientations.toSorted()).toEqual(
      [
        "BW..../....../....../....../....../......",
        "....WB/....../....../....../....../......",
        "B...../W...../....../....../....../......",
        ".....B/.....W/....../....../....../......",
        "....../....../....../....../....../BW....",
        "....../....../....../....../....../....WB",
        "....../....../....../....../W...../B.....",
        "....../....../....../....../.....W/.....B",
      ].toSorted(),
    );
  });
});

describe("measureTsumeReversiDifference", () => {
  const cases = [
    ["裏返しただけの盤", "....WB/....../....../....../....../......", 0],
    ["石の色が1つ違う盤", "....BB/....../....../....../....../......", 1],
    ["離れた所に石が1つ多い盤", "....WB/....../....../....../....../W.....", 1],
  ] as const;

  test.each(cases)(
    "%sとの、違うマスの数を返すこと",
    (_, notation, expected) => {
      const difference = measureTsumeReversiDifference(
        board,
        listTsumeReversiOrientations(parseTsumeReversiBoard(notation)),
      );

      expect(difference).toBe(expected);
    },
  );
});
