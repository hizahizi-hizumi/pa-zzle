import {
  actOnTangramExample,
  createTangramExampleBoard,
  describeTangramExampleRejection,
  isTangramExampleSolved,
} from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";
import {
  completionRuleExample,
  flipOperationExample,
  placementRuleExample,
  placeOperationExample,
  returnOperationExample,
  turnOperationExample,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";

describe("actOnTangramExample", () => {
  const cases = [
    ["完成", completionRuleExample, "placed"],
    ["置ける所", placementRuleExample, "placed"],
    ["回す操作", turnOperationExample, "turned"],
    ["裏返す操作", flipOperationExample, "flipped"],
    ["置く操作", placeOperationExample, "placed"],
    ["戻す操作", returnOperationExample, "returned"],
  ] as const;

  test.each(cases)(
    "%sの例で、手がかりの示す手が成り立つこと",
    (_, example, expected) => {
      const { operation } = actOnTangramExample(
        createTangramExampleBoard(example),
        example,
        example.action,
      );

      expect(operation?.type).toBe(expected);
    },
  );

  test("完成の例を、手がかりのとおりに置くと完成すること", () => {
    const played = actOnTangramExample(
      createTangramExampleBoard(completionRuleExample),
      completionRuleExample,
      completionRuleExample.action,
    );
    const solved = isTangramExampleSolved(played, completionRuleExample);

    expect(solved).toBe(true);
  });

  test("手元に置き場所の無いピースは、手元へ戻さないこと", () => {
    const current = createTangramExampleBoard(completionRuleExample);
    const played = actOnTangramExample(current, completionRuleExample, {
      type: "tap",
      pieceIndex: 0,
    });

    expect(played).toBe(current);
  });
});

describe("describeTangramExampleRejection", () => {
  const rejected = actOnTangramExample(
    createTangramExampleBoard(placementRuleExample),
    placementRuleExample,
    { type: "drop", pieceIndex: 1, center: { x: 0.9, y: 0.9 } },
  );

  test("置いてあるピースに重ねて離すと、そのわけを返すこと", () => {
    const reason = describeTangramExampleRejection(rejected);

    expect(reason).toBe("ピースに重なる");
  });
});
