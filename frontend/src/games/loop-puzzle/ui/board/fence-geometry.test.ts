import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import {
  createEnclosurePath,
  type FencePiece,
  listFencePieces,
  traceFenceLoop,
} from "@/games/loop-puzzle/ui/board/fence-geometry";

/** 横2マス・縦1マス。点は上の段が 0・1・2、下の段が 3・4・5。横の辺は 0〜3、縦の辺は 4〜6。 */
const grid = { columns: 2, rows: 1 };

function drawLines(lines: readonly number[]) {
  return Array.from({ length: 7 }, (_, edge) =>
    lines.includes(edge) ? ("line" as const) : null,
  );
}

function describePiece(piece: FencePiece): string {
  return piece.kind === "post"
    ? `杭${piece.dot}`
    : `柵${piece.edge}:${piece.direction}`;
}

describe("listFencePieces", () => {
  test("縦の柵を、奥の段の杭と柵より手前、手前の段の杭と柵より奥に重ねること", () => {
    const pieces = listFencePieces(grid, drawLines([0, 2, 5])).map(
      describePiece,
    );

    expect(pieces).toEqual([
      "柵0:across",
      "杭0",
      "杭1",
      "杭2",
      "柵5:down",
      "柵2:across",
      "杭3",
      "杭4",
      "杭5",
    ]);
  });

  test("柵の付いた杭だけを、柵と同じ姿にすること", () => {
    const fencedDots = listFencePieces(grid, drawLines([0])).flatMap((piece) =>
      piece.kind === "post" && piece.fenced ? [piece.dot] : [],
    );

    expect(fencedDots).toEqual([0, 1]);
  });

  test.each([
    ["左の杭につながる柵は、左から", [0, 4], 0, false],
    ["右の杭につながる柵は、右から", [0, 1], 0, true],
  ])("%s板を立てること", (_, lines, edge, expected) => {
    const section = listFencePieces(grid, drawLines(lines)).find(
      (piece) => piece.kind === "section" && piece.edge === edge,
    );

    expect(section).toMatchObject({ fromEnd: expected });
  });
});

describe("traceFenceLoop", () => {
  const edgeStates = createLoopPuzzleEnclosingLines(grid, [0]);

  test("最後に閉じた柵から、通り終えて着く杭と一緒に輪を1周すること", () => {
    const loop = traceFenceLoop(grid, edgeStates, 5);

    expect(loop).toEqual({ edges: [5, 2, 4, 0], dots: [4, 3, 0, 1] });
  });

  test.each([
    ["最後に変えた所が無い", null],
    ["最後に変えた所が輪に無い", 6],
  ])("%s場合は、最上段の左から始めること", (_, firstEdge) => {
    const { edges } = traceFenceLoop(grid, edgeStates, firstEdge);

    expect(edges).toEqual([0, 5, 2, 4]);
  });
});

describe("createEnclosurePath", () => {
  test("輪の杭を順に結んで、囲いの中を塗る形にすること", () => {
    const loop = traceFenceLoop(
      grid,
      createLoopPuzzleEnclosingLines(grid, [0]),
      null,
    );

    const path = createEnclosurePath(grid, loop);

    expect(path).toBe("M1 0L1 1L0 1L0 0Z");
  });
});
