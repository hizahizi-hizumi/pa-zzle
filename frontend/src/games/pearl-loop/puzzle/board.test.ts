import {
  formatPearlLoopBoard,
  parsePearlLoopBoard,
} from "@/games/pearl-loop/puzzle/board";

describe("parsePearlLoopBoard", () => {
  test("段ごとの文字から、真珠をマスの番号の順に並べること", () => {
    const board = parsePearlLoopBoard([".W.", "B.."]);

    expect(board).toEqual({
      columns: 3,
      rows: 2,
      pearls: [null, "white", null, "black", null, null],
    });
  });

  test.each([
    ["段の無い盤面", []],
    ["長さの違う段", ["W.", "B"]],
    ["知らない文字", ["W1"]],
  ])("%sを拒否すること", (_, rows) => {
    const act = () => parsePearlLoopBoard(rows);

    expect(act).toThrow(RangeError);
  });
});

describe("formatPearlLoopBoard", () => {
  const rows = [".W.", "B.."];

  test("読み込む前と同じ段の文字へ戻すこと", () => {
    const formatted = formatPearlLoopBoard(parsePearlLoopBoard(rows));

    expect(formatted).toEqual(rows);
  });
});
