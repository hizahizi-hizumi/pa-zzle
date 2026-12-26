import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import {
  createEnclosurePath,
  createLoopPath,
  listLinePaths,
  traceLoop,
} from "@/games/loop-puzzle/ui/board/loop-geometry";

/** 横2マス・縦1マス。点は上の段が 0・1・2、下の段が 3・4・5。横の辺は 0〜3、縦の辺は 4〜6。 */
const grid = { columns: 2, rows: 1 };

function drawLines(lines: readonly number[]) {
  return Array.from({ length: 7 }, (_, edge) =>
    lines.includes(edge) ? ("line" as const) : null,
  );
}

describe("listLinePaths", () => {
  test.each([
    ["まっすぐ続く線", [0, 1], ["M0 0L200 0"]],
    ["直角に曲がる線", [0, 4], ["M100 0L24 0A24 24 0 0 0 0 24L0 100"]],
    [
      "閉じた線",
      [0, 2, 4, 5],
      [
        "M50 0L76 0A24 24 0 0 1 100 24L100 76A24 24 0 0 1 76 100L24 100A24 24 0 0 1 0 76L0 24A24 24 0 0 1 24 0L50 0Z",
      ],
    ],
  ])("%s を、途切れない1本にすること", (_, lines, expected) => {
    const paths = listLinePaths(grid, drawLines(lines));

    expect(paths).toEqual(expected);
  });

  test("枝分かれした点からは、丸めずに別々の線にすること", () => {
    const paths = listLinePaths(grid, drawLines([0, 1, 5]));

    expect(paths).toEqual(["M0 0L100 0", "M100 0L200 0", "M100 0L100 100"]);
  });
});

describe("traceLoop", () => {
  const edgeStates = createLoopPuzzleEnclosingLines(grid, [0]);

  test("最後に閉じた線から、通り終えて着く点と一緒に輪を1周すること", () => {
    const loop = traceLoop(grid, edgeStates, 5);

    expect(loop).toEqual({ edges: [5, 2, 4, 0], dots: [4, 3, 0, 1] });
  });

  test.each([
    ["最後に変えた所が無い", null],
    ["最後に変えた所が輪に無い", 6],
  ])("%sなら、最上段の左から始めること", (_, firstEdge) => {
    const { edges } = traceLoop(grid, edgeStates, firstEdge);

    expect(edges).toEqual([0, 5, 2, 4]);
  });
});

describe("createLoopPath", () => {
  const loop = traceLoop(grid, createLoopPuzzleEnclosingLines(grid, [0]), 2);

  test("最後に閉じた線の真ん中から始めること", () => {
    const path = createLoopPath(grid, loop);

    expect(path).toMatch(/^M50 100L.*L50 100Z$/);
  });
});

describe("createEnclosurePath", () => {
  const loop = traceLoop(grid, createLoopPuzzleEnclosingLines(grid, [0]), null);

  test("輪の点を順に結んで、輪の中を塗る形にすること", () => {
    const path = createEnclosurePath(grid, loop);

    expect(path).toBe("M1 0L1 1L0 1L0 0Z");
  });
});
