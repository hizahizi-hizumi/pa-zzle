import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  assertRopeUntangleBoard,
  listEmptyHoles,
  listRopeUntangleHoles,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import {
  findRopeEndBlock,
  isSameRopeArrangement,
} from "@/games/rope-untangle/puzzle/rules";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";

describe("moveRopeEnd", () => {
  // 下から 0・1・2。2 だけが動かせ、2 の端の 8 は留めてある。
  const { board, ropes } = parseRopeUntangleArrangement("10:05-27-48:8");

  test("端を空いた穴へ移し、反対の端を残して、そのロープをいちばん上に乗せること", () => {
    const untangled = parseRopeUntangleArrangement("10:34-05-27:");

    const moved = moveRopeEnd(untangled.board, untangled.ropes, 3, 6);

    expect(moved).toEqual([
      { id: 1, holes: [0, 5] },
      { id: 2, holes: [2, 7] },
      { id: 0, holes: [6, 4] },
    ]);
  });

  const refusedMoves = [
    ["元の穴", 4, 4],
    ["ふさがった穴", 4, 7],
    ["盤に無い穴", 4, 10],
    ["空いた穴から", 1, 3],
    ["上にロープが乗っている端から", 0, 1],
    ["留めてある端から", 8, 9],
  ] as const;

  test.each(refusedMoves)(
    "手にならない動かし方を受け付けないこと: %s",
    (_, fromHole, toHole) => {
      const moved = moveRopeEnd(board, ropes, fromHole, toHole);

      expect(moved).toBeNull();
    },
  );

  describe("でたらめに200手打った場合", () => {
    const start = parseRopeUntangleArrangement("15:01-2e-48-5b-6c-7d-9a:07");
    let random: ReturnType<typeof createProblemSeededRandom>;

    beforeEach(() => {
      random = createProblemSeededRandom("rope-untangle:transitions");
    });

    function pickMove(ropes: RopeUntangleRopes): [number, number] {
      const emptyHoles = listEmptyHoles(start.board, ropes);
      const movableHoles = listRopeUntangleHoles(start.board).filter(
        (hole) =>
          !emptyHoles.includes(hole) &&
          findRopeEndBlock(start.board, ropes, hole) === null,
      );
      return [
        pickProblemValue(movableHoles, random),
        pickProblemValue(emptyHoles, random),
      ];
    }

    test("どの手の後も正しい盤のままで、逆の手で打つ前に戻せること", () => {
      let current = start.ropes;
      const violations: unknown[] = [];

      for (let count = 0; count < 200; count += 1) {
        const [fromHole, toHole] = pickMove(current);
        const moved = moveRopeEnd(start.board, current, fromHole, toHole)!;
        assertRopeUntangleBoard(start.board, moved);
        const returned = moveRopeEnd(start.board, moved, toHole, fromHole)!;
        if (!isSameRopeArrangement(returned, current)) {
          violations.push({ current, fromHole, toHole });
        }
        current = moved;
      }

      expect(violations).toEqual([]);
    });
  });
});
