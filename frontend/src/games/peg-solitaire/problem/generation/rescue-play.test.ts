import { readPegPosition } from "@/games/peg-solitaire/problem/generation/peg-position";
import { createPositionReader } from "@/games/peg-solitaire/problem/generation/position-reader";
import { createRescuePlayer } from "@/games/peg-solitaire/problem/generation/rescue-play";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";

describe("createRescuePlayer", () => {
  // どれも、自然な手を選ぶ人には5手先より深い読みが要る問題。
  const shortcuts = [
    [
      "助けるのに最も手数のかかるペグ",
      "slowest",
      ".../.#./..#..#./..##..#/...###./.../..#",
    ],
    [
      "真ん中から最も遠いペグ",
      "outermost",
      ".../.#./......./.##..##/...##../..#/..#",
    ],
  ] as const;

  test.each(shortcuts)(
    "%sを最短で助けに行けば、先を読まなくても必ず解ける問題を見つけること",
    (_, planId, encodedPegs) => {
      const player = createRescuePlayer(createPositionReader());
      const depth = player.measureReadingDepth(
        readPegPosition(decodePegSolitairePegs(encodedPegs)),
        planId,
      );

      expect(depth).toBe(0);
    },
  );
});
