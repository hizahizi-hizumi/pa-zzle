import type { PackingPuzzleAction } from "@/games/packing-puzzle/play/operation";
import {
  actOnPackingPuzzleExample,
  createPackingPuzzleExampleBoard,
  getPackingPuzzleExampleHint,
  hasPackingPuzzleExampleChanged,
  isPackingPuzzleExampleSolved,
  judgePackingPuzzlePlacement,
  judgePackingPuzzleTurn,
  type PackingPuzzleExampleBoard,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/example-board";
import {
  completionRuleExample,
  type PackingPuzzleHowToPlayExample,
  placementRuleExamples,
  placeOperationExample,
  returnOperationExample,
  turnOperationExample,
  turnRuleExamples,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";

const [openGap, chocolateGap] = placementRuleExamples;
const [turnedGap, flippedGap] = turnRuleExamples;
const tap: PackingPuzzleAction = { type: "tap", pieceIndex: 0 };

function drop(row: number, column: number): PackingPuzzleAction {
  return { type: "drop", pieceIndex: 0, position: { row, column } };
}

function act(
  example: PackingPuzzleHowToPlayExample,
  actions: readonly PackingPuzzleAction[],
): PackingPuzzleExampleBoard {
  return actions.reduce(
    (current, action) => actOnPackingPuzzleExample(current, example, action),
    createPackingPuzzleExampleBoard(example),
  );
}

describe("getPackingPuzzleExampleHint", () => {
  const followedCases = [
    ["完成", completionRuleExample],
    ["置ける所", openGap],
    ["回すと入るすき間", turnedGap],
    ["裏返さないと入らないすき間", flippedGap],
    ["回す操作", turnOperationExample],
    ["運ぶ操作", placeOperationExample],
    ["手元に戻す操作", returnOperationExample],
  ] as const;

  test.each(followedCases)(
    "%sの例で、手がかりどおりに触ると、次の手を順に示して最後に消すこと",
    (_, example) => {
      const hints = example.hand.map((_, step) =>
        getPackingPuzzleExampleHint(
          act(example, example.hand.slice(0, step)),
          example,
        ),
      );
      const last = getPackingPuzzleExampleHint(
        act(example, example.hand),
        example,
      );

      expect(hints).toEqual(example.hand);
      expect(last).toBeNull();
    },
  );

  test("手がかりと違う手を打つと消し、始めの形に戻るとまた示すこと", () => {
    const turned = act(openGap, [tap]);
    const restored = act(openGap, [tap, tap, tap, tap]);

    const hints = [turned, restored].map((board) =>
      getPackingPuzzleExampleHint(board, openGap),
    );

    expect(hints).toEqual([null, openGap.hand[0]]);
  });

  test("置けない所で離すと、盤面が変わるまで示さないこと", () => {
    const rejected = act(chocolateGap, chocolateGap.hand);

    const hint = getPackingPuzzleExampleHint(rejected, chocolateGap);

    expect(rejected.operation?.type).toBe("rejected");
    expect(hint).toBeNull();
    expect(hasPackingPuzzleExampleChanged(rejected, chocolateGap)).toBe(false);
  });
});

describe("judgePackingPuzzlePlacement", () => {
  const cases = [
    ["置ける所の例の始め", openGap, [], { verdict: "allowed" }],
    ["置いた後", openGap, openGap.hand, { verdict: "done" }],
    [
      "枠からはみ出して離した後",
      openGap,
      [drop(2, 0)],
      { verdict: "disallowed", reason: "枠からはみ出す" },
    ],
    [
      "チョコに重なる例の始め",
      chocolateGap,
      [],
      { verdict: "disallowed", reason: "チョコに重なる" },
    ],
    [
      "チョコに重ねて離した後",
      chocolateGap,
      chocolateGap.hand,
      { verdict: "disallowed", reason: "チョコに重なる" },
    ],
  ] as const;

  test.each(cases)("%sを判定すること", (_, example, actions, expected) => {
    const answer = judgePackingPuzzlePlacement(act(example, actions), example);

    expect(answer).toEqual(expected);
  });
});

describe("judgePackingPuzzleTurn", () => {
  const cases = [
    ["回すと合うすき間", turnedGap, [], "allowed"],
    ["回して入れた後", turnedGap, turnedGap.hand, "done"],
    ["裏返さないと合わないすき間", flippedGap, [], "disallowed"],
    [
      "裏返さないと合わないすき間で1回回した後",
      flippedGap,
      [tap],
      "disallowed",
    ],
  ] as const;

  test.each(cases)("%sを判定すること", (_, example, actions, expected) => {
    const { verdict } = judgePackingPuzzleTurn(act(example, actions), example);

    expect(verdict).toBe(expected);
  });
});

describe("isPackingPuzzleExampleSolved", () => {
  test("完成の例で、手がかりどおりに入れると完成すること", () => {
    const solved = isPackingPuzzleExampleSolved(
      act(completionRuleExample, completionRuleExample.hand),
      completionRuleExample,
    );

    expect(solved).toBe(true);
  });
});
