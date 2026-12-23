import type { PackingPuzzleAction } from "@/games/packing-puzzle/play/operation";
import {
  actOnPackingPuzzleExample,
  createPackingPuzzleExampleBoard,
  describePackingPuzzleExampleRejection,
  getPackingPuzzleExampleHint,
  hasPackingPuzzleExampleChanged,
  isPackingPuzzleExampleSolved,
  judgePackingPuzzlePiece,
  type PackingPuzzleExampleBoard,
  resumePackingPuzzleExample,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/example-board";
import {
  completionRuleExample,
  moveOperationExample,
  type PackingPuzzleHowToPlayExample,
  placementRuleExamples,
  placeOperationExample,
  returnOperationExample,
  turnOperationExample,
  turnRuleExamples,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";

const [openGap, roundCookieGap] = placementRuleExamples;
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
    ["運んで置く操作", placeOperationExample],
    ["運んで置き直す操作", moveOperationExample],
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
    const rejected = act(roundCookieGap, roundCookieGap.hand);

    const hint = getPackingPuzzleExampleHint(rejected, roundCookieGap);

    expect(rejected.operation?.type).toBe("rejected");
    expect(hint).toBeNull();
    expect(hasPackingPuzzleExampleChanged(rejected, roundCookieGap)).toBe(
      false,
    );
  });
});

describe("例が見せる手", () => {
  const reachedCases = [
    ["完成", completionRuleExample],
    ["置ける所", openGap],
    ["回すと入るすき間", turnedGap],
    ["回す操作", turnOperationExample],
    ["運んで置く操作", placeOperationExample],
    ["運んで置き直す操作", moveOperationExample],
    ["手元に戻す操作", returnOperationExample],
  ] as const;

  test.each(reachedCases)(
    "%sの例の手は、どれも本番で通ること",
    (_, example) => {
      const operations = example.hand.map(
        (_action, step) =>
          act(example, example.hand.slice(0, step + 1)).operation,
      );

      expect(operations.map((operation) => operation?.type)).not.toContain(
        "rejected",
      );
    },
  );
});

describe("resumePackingPuzzleExample", () => {
  test("弾かれた後につかみ直すと、また手がかりを示し、知らせの番号はくり返さないこと", () => {
    const rejected = act(roundCookieGap, roundCookieGap.hand);

    const resumed = resumePackingPuzzleExample(rejected, roundCookieGap);
    const rejectedAgain = actOnPackingPuzzleExample(
      resumed,
      roundCookieGap,
      roundCookieGap.hand[0]!,
    );

    expect(getPackingPuzzleExampleHint(resumed, roundCookieGap)).toEqual(
      roundCookieGap.hand[0],
    );
    expect(rejectedAgain.operation?.id).not.toBe(rejected.operation?.id);
  });

  test("盤面を変えた後なら、つかみ直しても手がかりを示さないこと", () => {
    const rejected = act(openGap, [tap, drop(2, 0)]);

    const resumed = resumePackingPuzzleExample(rejected, openGap);

    expect(getPackingPuzzleExampleHint(resumed, openGap)).toBeNull();
  });
});

describe("describePackingPuzzleExampleRejection", () => {
  const cases = [
    [
      "丸いクッキーに重ねて離した後",
      roundCookieGap,
      roundCookieGap.hand,
      "丸いクッキーに重なる",
    ],
    ["枠からはみ出して離した後", openGap, [drop(2, 0)], "枠からはみ出す"],
    [
      "置いてあるピースに重ねて離した後",
      completionRuleExample,
      [{ type: "drop", pieceIndex: 1, position: { row: 0, column: 0 } }],
      "ピースに重なる",
    ],
    ["置いた後", openGap, openGap.hand, undefined],
  ] as const;

  test.each(cases)("%sのわけを返すこと", (_, example, actions, expected) => {
    const reason = describePackingPuzzleExampleRejection(
      act(example, actions),
      example,
    );

    expect(reason).toBe(expected);
  });
});

describe("judgePackingPuzzlePiece", () => {
  const cases = [
    ["置ける所の例の始め", openGap, [], "allowed"],
    ["置ける所の例で置いた後", openGap, openGap.hand, "done"],
    ["どこにも入らない例の始め", roundCookieGap, [], "disallowed"],
    ["どこにも入らない例で1回回した後", roundCookieGap, [tap], "disallowed"],
    [
      "どこにも入らない例で2回回した後",
      roundCookieGap,
      [tap, tap],
      "disallowed",
    ],
    [
      "どこにも入らない例で3回回した後",
      roundCookieGap,
      [tap, tap, tap],
      "disallowed",
    ],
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
    const answer = judgePackingPuzzlePiece(act(example, actions), example);

    expect(answer).toBe(expected);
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
