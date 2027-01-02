import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import {
  findTangramObstacle,
  listTangramBlockingEdges,
  measureTangramCoverage,
} from "@/games/tangram/puzzle/covered-area";

const { board, solution } = solvedBoards.square;
const [squareIndex, smallIndex] = [4, 5] as const;
const initial = createInitialTangramState(board);

describe("measureTangramCoverage", () => {
  const onlyLarge = initial.with(0, solution[0]!);

  test("影からはみ出す面積と、置いてあるピースに重なる面積を返すこと", () => {
    const coverage = measureTangramCoverage(board, onlyLarge, squareIndex, {
      x: 3.5,
      y: 3.5,
    });

    expect(coverage.pieceArea).toBeCloseTo(2, 6);
    expect(coverage.outsideArea).toBeCloseTo(0.5, 6);
    expect(coverage.overlappedArea).toBeCloseTo(0.75, 6);
  });
});

describe("findTangramObstacle", () => {
  const onlyLarge = initial.with(0, solution[0]!);
  const cases = [
    ["影からのはみ出しのほうが広い所", { x: 4, y: 1 }, "outside"],
    ["ほかのピースとの重なりのほうが広い所", { x: 2, y: 3.2 }, "piece"],
    ["半分より多くが影の外にある所", { x: 4.2, y: 3.1 }, "outside"],
    ["ほとんどが影の外にある所", { x: 5, y: 2 }, null],
    ["角を合わせて置ける所", { x: 1.2, y: 1 }, null],
  ] as const;

  test.each(cases)("%sで、妨げた物を返すこと", (_, center, expected) => {
    const obstacle = findTangramObstacle(board, onlyLarge, squareIndex, center);

    expect(obstacle).toBe(expected);
  });

  test("影に収まっても、合わせられる角が近くに無い所では、角が無いことを返すこと", () => {
    const obstacle = findTangramObstacle(board, initial, smallIndex, {
      x: 2,
      y: 4 / 3,
    });

    expect(obstacle).toBe("no-corner");
  });
});

describe("listTangramBlockingEdges", () => {
  const onlyLarge = initial.with(0, solution[0]!);

  test("ピースの中を通る所だけを、影の輪郭と置いてあるピースの縁から返すこと", () => {
    const edges = listTangramBlockingEdges(board, onlyLarge, squareIndex, {
      x: 3.5,
      y: 3,
    });
    const rounded = edges.map((edge) =>
      edge.map(({ x, y }) => [x, y].map((value) => Math.round(value * 4) / 4)),
    );

    expect(rounded).toEqual([
      [
        [4, 2.5],
        [4, 3.5],
      ],
      [
        [2.75, 2.75],
        [3.75, 3.75],
      ],
    ]);
  });

  test("縁が触れているだけの所では、何も返さないこと", () => {
    const edges = listTangramBlockingEdges(board, onlyLarge, squareIndex, {
      x: 3,
      y: 2,
    });

    expect(edges).toEqual([]);
  });
});
