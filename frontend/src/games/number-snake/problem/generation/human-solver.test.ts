import {
  measureNumberSnakeEntryRatio,
  traceNumberSnakeHumanSolve,
} from "@/games/number-snake/problem/generation/human-solver";
import { parseNumberSnakeBoard } from "@/games/number-snake/puzzle/board";

describe("traceNumberSnakeHumanSolve", () => {
  const boardReadableFromDeadEnds = parseNumberSnakeBoard([
    "10 .  14 .  16 .  23 .",
    ".  12 .  17 .  20 .  .",
    ".  .  64 63 62 .  25 .",
    "52 .  7  .  60 .  .  26",
    ".  .  .  .  57 .  .  30",
    ".  49 .  1  2  .  .  .",
    ".  47 44 4  .  39 36 .",
    ".  .  .  .  .  .  .  .",
  ]);

  const cases = [
    [
      "前後の数字から入れるマスが1つに決まる盤面",
      ["1 2 3", "6 . 4", "7 8 9"],
      ["number-reading"],
    ],
    [
      "歩数では届く角が、4には行き止まりになって決まる盤面",
      [". 1 .", "6 . 2", "7 8 9"],
      ["cell-reading"],
    ],
    [
      "6の周りの空きが2つだけなので、そこが5と7に決まる盤面",
      [". . 6", ". . 9", "1 . ."],
      ["cell-reading"],
    ],
    [
      "2つ先の数字が同じマスへ戻るしかない置き方を除くと決まる盤面",
      ["7 . 9", ". 8 .", ". . 1"],
      ["cell-reading", "number-reading"],
    ],
  ] as const;

  test.each(cases)("%sを、いちばん軽い読みで解くこと", (_, rows, expected) => {
    const solve = traceNumberSnakeHumanSolve(parseNumberSnakeBoard(rows));

    expect(solve.status).toBe("solved");
    expect(solve.steps.map(({ type }) => type)).toEqual(expected);
  });

  test("角と袋小路が行き止まりになることを見れば、先をたどらずに解ける盤面では、先をたどらないこと", () => {
    const { status, steps } = traceNumberSnakeHumanSolve(
      boardReadableFromDeadEnds,
    );

    expect(status).toBe("solved");
    expect(steps.filter(({ type }) => type === "lookahead")).toEqual([]);
  });
});

describe("measureNumberSnakeEntryRatio", () => {
  const board = parseNumberSnakeBoard(["1 2 3", "6 . 4", "7 8 9"]);

  test("解き始めの1回の読みで決まる数字の割合を返すこと", () => {
    const entryRatio = measureNumberSnakeEntryRatio(board);

    expect(entryRatio).toBe(1);
  });
});
