import { createEmptyLoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import type { LoopPuzzleGrid } from "@/games/loop-puzzle/puzzle/grid";
import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import {
  createLoopPath,
  createStringPath,
  getEdgeSegment,
} from "@/games/loop-puzzle/ui/board/string-geometry";

/** 横の辺は 0〜5、縦の辺は 6〜11。 */
const grid: LoopPuzzleGrid = { columns: 2, rows: 2 };
const empty = createEmptyLoopPuzzleEdgeStates(grid);

describe("createStringPath", () => {
  test.each([
    ["1本だけの線", [0], "M0 0L1 0"],
    ["まっすぐ通る2本", [0, 1], "M0 0L1 0M1 0L2 0"],
    [
      "角で曲がる2本。ピンの外側に掛けて回す",
      [0, 7],
      "M0 0L1 -0.08M1.08 0L1 1M1.08 0A0.08 0.08 0 0 0 1 -0.08",
    ],
    ["枝分かれする3本", [0, 1, 7], "M0 0L1 0M1 0L2 0M1 0L1 1"],
  ] as const)("%s を描くこと", (_, edges, expected) => {
    const edgeStates = edges.reduce(
      (states, edge) => states.with(edge, "line"),
      empty,
    );

    const path = createStringPath(grid, edgeStates);

    expect(path).toBe(expected);
  });
});

describe("getEdgeSegment", () => {
  const bent = empty.with(0, "line").with(7, "line");

  test.each([
    [
      "角で曲がる線では、ひもと同じくピンの外側へずれる",
      0,
      { start: { x: 0, y: 0 }, end: { x: 1, y: -0.08 } },
    ],
    [
      "線の無い辺では、点と点を結ぶ",
      1,
      { start: { x: 1, y: 0 }, end: { x: 2, y: 0 } },
    ],
  ])("%s こと", (_, edge, expected) => {
    const segment = getEdgeSegment(grid, bent, edge);

    expect(segment).toEqual(expected);
  });
});

describe("createLoopPath", () => {
  test("最上段の左の点から右回りに、すべての角でピンの外側を回って閉じること", () => {
    const path = createLoopPath(
      grid,
      createLoopPuzzleEnclosingLines(grid, [0]),
      null,
    );

    expect(path).toBe(
      "M0 -0.08L1 -0.08A0.08 0.08 0 0 1 1.08 0L1.08 1A0.08 0.08 0 0 1 1 1.08L0 1.08A0.08 0.08 0 0 1 -0.08 1L-0.08 0A0.08 0.08 0 0 1 0 -0.08Z",
    );
  });

  test("輪の辺を渡すと、その辺から右回りに1周すること", () => {
    const path = createLoopPath(
      grid,
      createLoopPuzzleEnclosingLines(grid, [0]),
      2,
    );

    expect(path).toBe(
      "M1 1.08L0 1.08A0.08 0.08 0 0 1 -0.08 1L-0.08 0A0.08 0.08 0 0 1 0 -0.08L1 -0.08A0.08 0.08 0 0 1 1.08 0L1.08 1A0.08 0.08 0 0 1 1 1.08Z",
    );
  });

  test("線の無い盤では空にすること", () => {
    const path = createLoopPath(grid, empty, null);

    expect(path).toBe("");
  });
});
