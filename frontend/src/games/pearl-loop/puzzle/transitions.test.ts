import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeState,
} from "@/games/pearl-loop/puzzle/edge-state";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";
import {
  applyPearlLoopStroke,
  cyclePearlLoopEdge,
  movePearlLoopStroke,
  tapPearlLoopEdge,
} from "@/games/pearl-loop/puzzle/transitions";

const grid = { columns: 6, rows: 2 };
const empty = createEmptyPearlLoopEdgeStates(grid);

describe("tapPearlLoopEdge", () => {
  test.each([
    ["空白", null, "cross"],
    ["×", "cross", null],
    ["糸", "thread", null],
  ] as const)(
    "%sの境目を押すと、%s から %s にすること",
    (_, state, expected) => {
      const edgeStates = tapPearlLoopEdge(empty.with(3, state), 3);

      expect(edgeStates).toEqual(empty.with(3, expected));
    },
  );

  test("盤に無い境目では盤面をそのまま返すこと", () => {
    const edgeStates = tapPearlLoopEdge(empty, empty.length);

    expect(edgeStates).toBe(empty);
  });
});

describe("cyclePearlLoopEdge", () => {
  test("空白・糸・×の順に回すこと", () => {
    const states: PearlLoopEdgeState[] = [];
    let edgeStates = empty;
    for (let press = 0; press < 3; press += 1) {
      edgeStates = cyclePearlLoopEdge(edgeStates, 3);
      states.push(edgeStates[3] ?? null);
    }

    expect(states).toEqual(["thread", "cross", null]);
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
    ["1本だけなぞって消す", [1, 2], ["╶╴╶─╴・", "・・・・・・"]],
    ["端から2本なぞって消す", [4, 3, 2], ["╶─╴・・・", "・・・・・・"]],
    [
      "3本なぞって消し、1本行き過ぎる",
      [1, 2, 3, 4, 5],
      ["╶╴・・・・", "・・・・・・"],
    ],
    [
      "3本なぞって消し、2本行き過ぎると全部引く",
      [1, 2, 3, 4, 5, 11],
      ["╶────┐", "・・・・・╵"],
    ],
  ])("%sこと", (_, strokeCells, expected) => {
    const edgeStates = applyPearlLoopStroke(grid, drawn, strokeCells);

    expect(edgeStates).toEqual(parsePearlLoopThreads(expected));
  });

  test("×の上をなぞると糸に変えること", () => {
    const edgeStates = applyPearlLoopStroke(
      grid,
      empty.with(0, "cross").with(4, "cross"),
      [0, 1],
    );

    expect(edgeStates).toEqual(empty.with(0, "thread").with(4, "cross"));
  });

  test("消すなぞりで行き過ぎた先の×を残すこと", () => {
    const edgeStates = applyPearlLoopStroke(
      grid,
      drawn.with(4, "cross"),
      [1, 2, 3, 4, 5],
    );

    expect(edgeStates).toEqual(empty.with(0, "thread").with(4, "cross"));
  });
});
