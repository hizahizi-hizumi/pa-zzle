import { createEmptyPearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  applyPearlLoopStroke,
  cyclePearlLoopEdge,
  getNextPearlLoopEdgeState,
  movePearlLoopStroke,
} from "@/games/pearl-loop/puzzle/transitions";

const grid = { columns: 6, rows: 2 };
const empty = createEmptyPearlLoopEdgeStates(grid);

describe("getNextPearlLoopEdgeState", () => {
  test.each([
    ["forward", null, "thread"],
    ["forward", "thread", "cross"],
    ["forward", "cross", null],
    ["backward", null, "cross"],
    ["backward", "cross", "thread"],
    ["backward", "thread", null],
  ] as const)("%s で %s の次を %s にすること", (direction, state, expected) => {
    const next = getNextPearlLoopEdgeState(state, direction, "thread");

    expect(next).toBe(expected);
  });

  describe("× を付ける間の場合", () => {
    test.each([
      ["forward", null, "cross"],
      ["forward", "thread", "cross"],
      ["forward", "cross", null],
      ["backward", null, "cross"],
      ["backward", "thread", "cross"],
      ["backward", "cross", null],
    ] as const)(
      "%s で %s の次を %s にすること",
      (direction, state, expected) => {
        const next = getNextPearlLoopEdgeState(state, direction, "cross");

        expect(next).toBe(expected);
      },
    );
  });
});

describe("cyclePearlLoopEdge", () => {
  test("押した境目だけを次の状態にすること", () => {
    const edgeStates = cyclePearlLoopEdge(empty, 3, "forward", "thread");

    expect(edgeStates).toEqual(empty.with(3, "thread"));
  });

  test("盤に無い境目では盤面をそのまま返すこと", () => {
    const edgeStates = cyclePearlLoopEdge(
      empty,
      empty.length,
      "forward",
      "thread",
    );

    expect(edgeStates).toBe(empty);
  });
});

describe("movePearlLoopStroke", () => {
  test.each([
    ["隣のマスへ進むと足す", [0, 1], 2, [0, 1, 2]],
    ["直前のマスへ戻ると最後の1マスを取り消す", [0, 1, 2], 1, [0, 1]],
    ["直前でない通ったマスへも進む", [0, 1, 7, 6], 0, [0, 1, 7, 6, 0]],
    ["隣でないマスへは進まない", [0, 1], 3, [0, 1]],
  ])("%sこと", (_, strokeCells, cell, expected) => {
    const moved = movePearlLoopStroke(grid, strokeCells, cell);

    expect(moved).toEqual(expected);
  });
});

describe("applyPearlLoopStroke", () => {
  /** 上の段の左から5マスを通る、4本の糸。 */
  const drawn = parsePearlLoopThreads(["╶───╴・", "・・・・・・"]);

  test.each([
    ["糸の無い所をなぞると引く", [6, 7, 8], ["╶───╴・", "╶─╴・・・"]],
    ["端から延ばす", [4, 5], ["╶────╴", "・・・・・・"]],
    ["1マス手前から延ばす", [3, 4, 5], ["╶────╴", "・・・・・・"]],
    ["2マス手前から延ばす", [2, 3, 4, 5], ["╶────╴", "・・・・・・"]],
    [
      "離れた所からつないで、1本行き過ぎる",
      [11, 5, 4, 3],
      ["╶────┐", "・・・・・╵"],
    ],
    [
      "引いた糸の上だけをなぞっても消さない",
      [4, 3, 2],
      ["╶───╴・", "・・・・・・"],
    ],
  ])("%sこと", (_, strokeCells, expected) => {
    const edgeStates = applyPearlLoopStroke(grid, drawn, strokeCells, "thread");

    expect(edgeStates).toEqual(parsePearlLoopThreads(expected));
  });

  test("×の上をなぞると糸に変えること", () => {
    const edgeStates = applyPearlLoopStroke(
      grid,
      empty.with(0, "cross").with(4, "cross"),
      [0, 1],
      "thread",
    );

    expect(edgeStates).toEqual(empty.with(0, "thread").with(4, "cross"));
  });

  describe("× を付ける間の場合", () => {
    const marked = parsePearlLoopThreads(["・╶╴・・・", "・・・・・・"]).with(
      2,
      "cross",
    );

    test("空白だけを×にし、糸と×を変えないこと", () => {
      const edgeStates = applyPearlLoopStroke(
        grid,
        marked,
        [0, 1, 2, 3, 4],
        "cross",
      );

      expect(edgeStates).toEqual(marked.with(0, "cross").with(3, "cross"));
    });
  });
});
