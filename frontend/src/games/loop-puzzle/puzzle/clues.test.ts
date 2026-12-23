import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  getLoopPuzzleClueState,
  isEveryLoopPuzzleClueMatched,
} from "@/games/loop-puzzle/puzzle/clues";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeState,
} from "@/games/loop-puzzle/puzzle/edge-state";

/** 1マスの盤。辺は上・下・左・右の順に並ぶ。 */
type SingleCellEdges = readonly [
  LoopPuzzleEdgeState,
  LoopPuzzleEdgeState,
  LoopPuzzleEdgeState,
  LoopPuzzleEdgeState,
];

describe("getLoopPuzzleClueState", () => {
  const cases: readonly [string, string, SingleCellEdges, string | null][] = [
    ["線の足りない 2", "2", ["line", "cross", null, null], "open"],
    ["線がちょうどの 2", "2", ["line", "line", null, null], "settled"],
    ["線の多すぎる 2", "2", ["line", "line", "line", null], "over"],
    ["まわりが空白の 0", "0", [null, null, null, null], "open"],
    ["×が3つの 0", "0", ["cross", "cross", "cross", null], "open"],
    ["まわりが全部×の 0", "0", ["cross", "cross", "cross", "cross"], "settled"],
    ["線を引いた 0", "0", ["line", "cross", "cross", "cross"], "over"],
    ["数字の無いマス", ".", ["line", "line", "line", "line"], null],
  ];

  test.each(cases)("%s の状態を返すこと", (_, notation, edges, expected) => {
    const state = getLoopPuzzleClueState(
      parseLoopPuzzleBoard([notation]),
      edges,
      0,
    );

    expect(state).toBe(expected);
  });
});

describe("isEveryLoopPuzzleClueMatched", () => {
  // 横の辺は上段2本・下段2本、縦の辺は左から3本。
  const board = parseLoopPuzzleBoard(["10"]);
  const empty = createEmptyLoopPuzzleEdgeStates(board);

  test.each([
    [
      "0 のまわりに×が無くても、線の数が全部合う盤",
      empty.with(0, "line"),
      true,
    ],
    ["線の足りない数字がある盤", empty, false],
    ["線の多すぎる数字がある盤", empty.with(0, "line").with(1, "line"), false],
  ] as const)("%s を判定すること", (_, edgeStates, expected) => {
    const result = isEveryLoopPuzzleClueMatched(board, edgeStates);

    expect(result).toBe(expected);
  });
});
