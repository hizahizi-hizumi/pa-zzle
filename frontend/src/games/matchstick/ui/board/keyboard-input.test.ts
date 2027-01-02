import { listMatchstickSticks } from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import { listMatchstickDestinations } from "@/games/matchstick/puzzle/moves";
import { getPlacePose } from "@/games/matchstick/ui/board/board-geometry";
import { findNextTargetIndex } from "@/games/matchstick/ui/board/keyboard-input";

describe("findNextTargetIndex", () => {
  const centers = [
    { x: 0, y: 0 },
    { x: 1, y: 0.4 },
    { x: 3, y: 0 },
    { x: 0, y: 2 },
  ];
  const cases = [
    ["right", 0, 1],
    ["left", 2, 1],
    ["down", 0, 3],
    ["up", 0, 0],
  ] as const;

  test.each(cases)(
    "%s の向きにある、いちばん近い所へ移り、無ければ動かないこと",
    (direction, current, expected) => {
      const next = findNextTargetIndex(centers, current, direction);

      expect(next).toBe(expected);
    },
  );

  const board = createMatchstickBoard("12-16=7");
  const targetCases = [
    ["棒", listMatchstickSticks(board)],
    [
      "置き場所",
      listMatchstickDestinations(board, listMatchstickSticks(board)[0]!),
    ],
  ] as const;

  test.each(targetCases)(
    "左端から矢印だけで、どの%sにも着けること",
    (_, targets) => {
      const poses = targets.map((target) =>
        getPlacePose({ startBoard: board, board, liftedStick: null }, target),
      );
      const reached = new Set([0]);
      for (const index of reached) {
        for (const direction of ["up", "right", "down", "left"] as const) {
          reached.add(findNextTargetIndex(poses, index, direction));
        }
      }

      expect(reached.size).toBe(targets.length);
    },
  );
});
