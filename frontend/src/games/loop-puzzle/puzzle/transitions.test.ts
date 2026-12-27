import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeState,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  cycleLoopPuzzleEdge,
  getNextLoopPuzzleEdgeState,
  type LoopPuzzleInputMode,
  moveLoopPuzzleStroke,
  startLoopPuzzleStroke,
} from "@/games/loop-puzzle/puzzle/transitions";

/** 横2×縦1 のマス。点は上段 0〜2・下段 3〜5。横の辺は上段 0・1、下段 2・3。縦の辺は左から 4・5・6。 */
const grid = { columns: 2, rows: 1 };
const empty = createEmptyLoopPuzzleEdgeStates(grid);

function trace(
  edgeStates: LoopPuzzleEdgeStates,
  dots: readonly number[],
  inputMode?: LoopPuzzleInputMode,
) {
  const [start = 0, ...rest] = dots;
  return rest.reduce(
    (step, dot) => moveLoopPuzzleStroke(grid, step, dot, inputMode),
    {
      edgeStates,
      stroke: startLoopPuzzleStroke(start),
    },
  );
}

describe("getNextLoopPuzzleEdgeState", () => {
  test.each([
    ["forward", null, "line"],
    ["forward", "line", "cross"],
    ["forward", "cross", null],
    ["backward", null, "cross"],
    ["backward", "cross", "line"],
    ["backward", "line", null],
  ] as const)("%s で %s の次を %s にすること", (direction, state, expected) => {
    const next = getNextLoopPuzzleEdgeState(state, direction);

    expect(next).toBe(expected);
  });

  describe("× を付ける間の場合", () => {
    test.each([
      ["forward", null, "cross"],
      ["forward", "line", "cross"],
      ["forward", "cross", null],
      ["backward", null, "cross"],
      ["backward", "line", "cross"],
      ["backward", "cross", null],
    ] as const)(
      "%s で %s の次を %s にすること",
      (direction, state, expected) => {
        const next = getNextLoopPuzzleEdgeState(state, direction, "cross");

        expect(next).toBe(expected);
      },
    );
  });
});

describe("cycleLoopPuzzleEdge", () => {
  test("選んだ辺だけを変えること", () => {
    const next = cycleLoopPuzzleEdge(empty, 5, "forward");

    expect(next).toEqual(empty.with(5, "line"));
  });

  test("盤に無い辺では盤面をそのまま返すこと", () => {
    const next = cycleLoopPuzzleEdge(empty, 7, "forward");

    expect(next).toBe(empty);
  });
});

describe("moveLoopPuzzleStroke", () => {
  const cases: readonly [
    string,
    Partial<Record<number, LoopPuzzleEdgeState>>,
    readonly number[],
    Partial<Record<number, LoopPuzzleEdgeState>>,
  ][] = [
    ["空白の辺を線にする", {}, [0, 1, 4], { 0: "line", 5: "line" }],
    ["既にある線を残す", { 0: "line" }, [0, 1, 2], { 0: "line", 1: "line" }],
    ["×を線にする", { 0: "cross" }, [0, 1], { 0: "line" }],
    ["直前の点へ戻ると空白に戻す", {}, [0, 1, 2, 1], { 0: "line" }],
    ["直前の点へ戻ると×に戻す", { 1: "cross" }, [1, 2, 1], { 1: "cross" }],
    ["直前の点へ戻っても元の線を残す", { 1: "line" }, [1, 2, 1], { 1: "line" }],
    ["続けて戻ると1本ずつ戻す", {}, [0, 1, 2, 1, 0], {}],
    [
      "輪を閉じて通った点に着いても巻き戻さない",
      {},
      [0, 1, 4, 3, 0],
      { 0: "line", 5: "line", 2: "line", 4: "line" },
    ],
    [
      "同じ辺をもう一度通ってから戻っても、先に引いた線を残す",
      {},
      [0, 1, 4, 3, 0, 1, 0],
      { 0: "line", 5: "line", 2: "line", 4: "line" },
    ],
    ["隣でない点へは進まない", {}, [0, 4], {}],
  ];

  test.each(cases)("%s こと", (_, before, dots, expected) => {
    const { edgeStates } = trace(Object.assign([...empty], before), dots);

    expect(edgeStates).toEqual(Object.assign([...empty], expected));
  });

  describe("× を付ける間の場合", () => {
    const crossCases: typeof cases = [
      ["空白の辺を×にする", {}, [0, 1, 4], { 0: "cross", 5: "cross" }],
      ["線を残す", { 0: "line" }, [0, 1, 2], { 0: "line", 1: "cross" }],
      ["×を残す", { 0: "cross" }, [0, 1, 2], { 0: "cross", 1: "cross" }],
      ["直前の点へ戻ると空白に戻す", {}, [0, 1, 2, 1], { 0: "cross" }],
      [
        "直前の点へ戻っても元の線を残す",
        { 1: "line" },
        [1, 2, 1],
        { 1: "line" },
      ],
    ];

    test.each(crossCases)("%s こと", (_, before, dots, expected) => {
      const { edgeStates } = trace(
        Object.assign([...empty], before),
        dots,
        "cross",
      );

      expect(edgeStates).toEqual(Object.assign([...empty], expected));
    });
  });

  describe("隣でない点へ動いた場合", () => {
    const step = { edgeStates: empty, stroke: startLoopPuzzleStroke(0) };

    test("同じなぞりを返すこと", () => {
      const next = moveLoopPuzzleStroke(grid, step, 4);

      expect(next.stroke).toBe(step.stroke);
    });
  });
});
