import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import {
  type DecimalEdge,
  findTangramBlockers,
  findTangramObstacle,
} from "@/games/tangram/puzzle/covered-area";

const { board, solution } = solvedBoards.square;
const [squareIndex, smallIndex] = [4, 5] as const;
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
      x: 3.5,
      y: 2,
    });

    expect(blockers.pieceIndexes).toEqual([]);
    expect(blockers.silhouetteEdges).toHaveLength(1);
    const [[start, end]] = blockers.silhouetteEdges as [DecimalEdge];
    expect([start.x, end.x]).toEqual([4, 4]);
  });

  const overlapCases = [
    ["1枚の中にすっぽり入った", { x: 2, y: 3.2 }, [0]],
    ["2枚にまたがった", { x: 2, y: 2 }, [0, 1]],
  ] as const;

  test.each(overlapCases)(
    "%sときは、重なったピースの番号を返すこと",
    (_, center, expected) => {
      const blockers = findTangramBlockers(board, filled, smallIndex, center);

      expect(blockers).toEqual({ silhouetteEdges: [], pieceIndexes: expected });
    },
  );
});
