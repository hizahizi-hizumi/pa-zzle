import { listPearlLoopEdgeChanges } from "@/games/pearl-loop/play/edge-changes";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeState,
} from "@/games/pearl-loop/puzzle/edge-state";

/** 横の辺は 0〜5、縦の辺は 6〜11。左上の黒には 0 と 6、右の列の白には 8 と 11 と 3 がつながる。 */
const board = parsePearlLoopBoard(["B..", "..W", "..."]);
const empty = createEmptyPearlLoopEdgeStates(board);

function fillEdges(
  states: Readonly<Record<number, PearlLoopEdgeState>>,
): PearlLoopEdgeState[] {
  return empty.map((state, edge) => states[edge] ?? state);
}

describe("listPearlLoopEdgeChanges", () => {
  test.each([
    ["真珠の無いマスの間に引いた糸", {}, { 1: "thread" }, ["line-drawn"]],
    ["×の上に引いた糸", { 1: "cross" }, { 1: "thread" }, ["line-drawn"]],
    ["真珠の1本目の糸", {}, { 0: "thread" }, ["line-drawn"]],
    [
      "黒い真珠の2本目の糸",
      { 0: "thread" },
      { 0: "thread", 6: "thread" },
      ["pearl-passed"],
    ],
    [
      "白い真珠を決まりに反して曲がる2本目の糸",
      { 8: "thread" },
      { 8: "thread", 3: "thread" },
      ["pearl-passed"],
    ],
    [
      "真珠で枝分かれする3本目の糸",
      { 8: "thread", 11: "thread" },
      { 8: "thread", 11: "thread", 3: "thread" },
      ["line-drawn"],
    ],
    [
      "真珠の両側に1度に引いた糸",
      {},
      { 0: "thread", 6: "thread" },
      ["line-drawn", "pearl-passed"],
    ],
    ["空白に付けた×", {}, { 1: "cross" }, ["cross-marked"]],
    ["糸から替わった×", { 1: "thread" }, { 1: "cross" }, ["cross-marked"]],
    ["消した糸", { 0: "thread", 6: "thread" }, { 0: "thread" }, ["emptied"]],
    ["消した×", { 1: "cross" }, {}, ["emptied"]],
    ["変わらない盤面", { 1: "cross" }, { 1: "cross" }, []],
  ] as const)("%s を見分けること", (_, before, after, expected) => {
    const changes = listPearlLoopEdgeChanges(
      board,
      fillEdges(before),
      fillEdges(after),
    );

    expect(changes).toEqual(expected);
  });
});
