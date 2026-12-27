import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";

describe("parsePearlLoopThreads", () => {
  test("罫線の文字がつながる境目だけを糸にすること", () => {
    const edgeStates = parsePearlLoopThreads(["┌─╴", "╵・・"]);

    expect(edgeStates).toEqual([
      "thread",
      "thread",
      null,
      null,
      "thread",
      null,
      null,
    ]);
  });

  test.each([
    ["知らない文字", ["＋"]],
    ["長さの違う段", ["・・", "・", "・・・"]],
    ["となりのマスにつながらない糸", ["╶・"]],
    ["盤の外へ出る糸", ["╶─"]],
  ])("%sを拒否すること", (_, rows) => {
    const act = () => parsePearlLoopThreads(rows);

    expect(act).toThrow(RangeError);
  });
});
