import { getSkyscrapersClueState } from "@/games/skyscrapers/puzzle/rules";
import {
  createSkyscrapersExampleSession,
  exampleViewpoint,
  isExampleViewBlockedBySameHeight,
  judgeSkyscrapersExampleView,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";

describe("judgeSkyscrapersExampleView", () => {
  const cases = [
    ["数が合う行", [2, 1, 4, 3], "matched", "allowed", false],
    ["数が合わない行", [1, 2, 4, 3], "unmatched", "disallowed", false],
    ["空き地が残る行", [3, 1, 4, null], "open", "incomplete", false],
    ["数は合うが同じ高さがある行", [3, 1, 4, 1], "open", "incomplete", true],
    [
      "数も合わず同じ高さがある行",
      [1, 1, 1, 1],
      "unmatched",
      "disallowed",
      false,
    ],
  ] as const;

  test.each(cases)(
    "%s を、本番の札の知らせどおりに判定すること",
    (_, heights, clueState, expectedVerdict, expectedBlocked) => {
      const session = createSkyscrapersExampleSession({
        rows: [heights],
        leftClue: 2,
      });

      const { verdict } = judgeSkyscrapersExampleView(session);
      const blocked = isExampleViewBlockedBySameHeight(session);

      expect(
        getSkyscrapersClueState(
          session.problem.board,
          session.puzzleState.heights,
          exampleViewpoint,
        ),
      ).toBe(clueState);
      expect([verdict, blocked]).toEqual([expectedVerdict, expectedBlocked]);
    },
  );

  test("光らせた街では、光っているビルが見えるビルだと言うこと", () => {
    const session = createSkyscrapersExampleSession({
      rows: [[2, 1, 4, 3]],
      leftClue: 2,
      viewed: true,
    });

    const { ruleReason } = judgeSkyscrapersExampleView(session);

    expect(ruleReason).toBe("光っている2棟が見える");
  });
});
