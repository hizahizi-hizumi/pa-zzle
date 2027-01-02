import {
  createInitialTangramState,
  getPlacedTangramPolygon,
} from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import {
  findTangramBlockers,
  findTangramObstacle,
} from "@/games/tangram/puzzle/covered-area";
import { getTangramPolygonCenter } from "@/games/tangram/puzzle/pieces";
import { performTangramAction } from "@/games/tangram/puzzle/transitions";

const { board, solution } = solvedBoards.square;
const squareIndex = 4;
const initial = createInitialTangramState(board);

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
});

describe("findTangramBlockers", () => {
  const filled = initial.with(0, solution[0]!).with(1, solution[1]!);

  test("はみ出したときは、ピースの中を通る影の輪郭だけを返すこと", () => {
    const blockers = findTangramBlockers(board, initial, squareIndex, {
      x: 4,
      y: 1,
    });

    expect(blockers.pieceIndexes).toEqual([]);
    expect(blockers.silhouetteEdges).toHaveLength(1);
    const { blocked, side } = blockers.silhouetteEdges[0]!;
    expect(blocked.map(({ x }) => x)).toEqual([4, 4]);
    expect(side).toEqual([
      { x: 4, y: 0 },
      { x: 4, y: 4 },
    ]);
  });

  const overlapCases = [
    ["1枚の中にすっぽり入った", { x: 2, y: 3.2 }, [0]],
    ["2枚にまたがった", { x: 2, y: 2 }, [0, 1]],
  ] as const;

  test.each(overlapCases)(
    "%sときは、重なったピースの番号を返すこと",
    (_, center, expected) => {
      const blockers = findTangramBlockers(board, filled, squareIndex, center);

      expect(blockers).toEqual({ silhouetteEdges: [], pieceIndexes: expected });
    },
  );

  test("角を合わせた先で重なるピースに触れずにはみ出したときは、影の縁を返すこと", () => {
    const mediumIndex = 2;
    const state = filled.with(mediumIndex, {
      turn: 0,
      flipped: false,
      position: null,
    });

    const blockers = findTangramBlockers(board, state, mediumIndex, {
      x: 2.2,
      y: 0.2,
    });

    expect(blockers.pieceIndexes).toEqual([]);
    expect(blockers.silhouetteEdges).toHaveLength(1);
  });

  describe("入る所に、ほかのピースが置いてある場合", () => {
    const { board: catBoard, solution: catSolution } = solvedBoards.cat;
    const largeIndex = 0;
    const { x, y } = getTangramPolygonCenter(
      getPlacedTangramPolygon(catSolution, largeIndex)!,
    );
    const blocked = performTangramAction(
      catBoard,
      catSolution.map((piece) => ({ ...piece, position: null })),
      { type: "drop", pieceIndex: squareIndex, center: { x, y } },
    );

    const slips = [
      ["左", -0.3, 0],
      ["右", 0.3, 0],
      ["上", 0, -0.3],
      ["下", 0, 0.3],
      ["左下", -0.2, 0.2],
      ["ずれ無し", 0, 0],
    ] as const;

    test.each(slips)(
      "指が%sにずれて影から少しはみ出しても、置いてあるピースだけを返すこと",
      (_, slipX, slipY) => {
        const center = { x: x + slipX, y: y + slipY };

        const blockers = findTangramBlockers(
          catBoard,
          blocked,
          largeIndex,
          center,
        );
        const obstacle = findTangramObstacle(
          catBoard,
          blocked,
          largeIndex,
          center,
        );

        expect(blockers).toEqual({
          silhouetteEdges: [],
          pieceIndexes: [squareIndex],
        });
        expect(obstacle).toBe("piece");
      },
    );
  });
});
