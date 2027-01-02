import { createMatchstickResult } from "@/games/matchstick/play/use-matchstick-play";
import { getMatchstickScoreCriteria } from "@/games/matchstick/ui/result/MatchstickResultScreen/score-criteria";

describe("getMatchstickScoreCriteria", () => {
  const accuracyCases = [
    [
      1,
      "60点から、ミス1回につき6点を減らす。ミスは、1本を動かしたのに、正しい式にならなかった回数。",
    ],
    [
      2,
      "60点から、ミス1回につき6点を減らす。ミスは、2本とも動かしたのに、正しい式にならなかった回数。",
    ],
  ] as const;

  test.each(accuracyCases)(
    "%i本を動かす問題の正確さは、動かし終えても正しくならなかった回数をミスと言うこと",
    (moveLimit, expected) => {
      const [accuracy] = getMatchstickScoreCriteria(
        createMatchstickResult(
          { elapsedMs: 60_000, missedPlacementCount: 1 },
          { moveLimit, calculationCount: 3, unfilteredCalculationCount: 9 },
        ),
      );

      expect(accuracy?.description).toContain(expected);
    },
  );
});
