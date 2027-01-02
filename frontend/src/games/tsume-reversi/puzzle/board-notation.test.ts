import { getTsumeReversiStone } from "@/games/tsume-reversi/puzzle/board";
import {
  formatTsumeReversiBoard,
  parseTsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board-notation";

const notation = "BW..../....../....../....../....../.....W";

describe("parseTsumeReversiBoard", () => {
  test("`B` を黒、`W` を白、`.` を空きのマスとして読むこと", () => {
    const board = parseTsumeReversiBoard(notation);

    const stones = [0, 1, 2, 35].map((cellIndex) =>
      getTsumeReversiStone(board, cellIndex),
    );

    expect(stones).toEqual(["black", "white", null, "white"]);
  });

  const invalidNotations = [
    ["行が足りない", "BW..../....../....../....../......"],
    ["行の長さが違う", "BW.../....../....../....../....../......"],
    ["知らない文字がある", "BX..../....../....../....../....../......"],
  ] as const;

  test.each(invalidNotations)("%s文字列を拒否すること", (_, invalid) => {
    const act = () => parseTsumeReversiBoard(invalid);

    expect(act).toThrow("Invalid Tsume Reversi board");
  });
});

describe("formatTsumeReversiBoard", () => {
  test("読み戻すと同じになる文字列に書くこと", () => {
    const formatted = formatTsumeReversiBoard(parseTsumeReversiBoard(notation));

    expect(formatted).toBe(notation);
  });
});
