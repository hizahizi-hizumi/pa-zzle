import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import {
  actOnTangramExample,
  createTangramExampleBoard,
  describeTangramExampleRejection,
  findTangramExampleSpot,
  getTangramExampleHint,
  hasTangramExampleChanged,
  isTangramExampleSolved,
  judgeTangramPiece,
  resumeTangramExample,
  type TangramExampleBoard,
} from "@/games/tangram/ui/TangramHowToPlayDialog/example-board";
import {
  completionRuleExample,
  flipOperationExample,
  insideRuleExamples,
  moveOperationExample,
  overlapRuleExamples,
  placeOperationExample,
  returnOperationExample,
  snapOperationExamples,
  type TangramHowToPlayExample,
  turnOperationExample,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";

const [fittingGap, overlappingGap] = overlapRuleExamples;
const [insideFits, sticksOut] = insideRuleExamples;

function play(
  example: TangramHowToPlayExample,
  ...actions: readonly TangramAction[]
): TangramExampleBoard {
  return actions.reduce(
    (current, action) => actOnTangramExample(current, example, action),
    createTangramExampleBoard(example),
  );
}

describe("actOnTangramExample", () => {
  const cases = [
    ["完成", completionRuleExample, "placed"],
    ["影に収まる", insideFits, "placed"],
    ["影からはみ出す", sticksOut, "rejected"],
    ["ほかのピースに重ならない", fittingGap, "placed"],
    ["ほかのピースに重なる", overlappingGap, "rejected"],
    ["回す操作", turnOperationExample, "turned"],
    ["裏返す操作", flipOperationExample, "flipped"],
    ["置く操作", placeOperationExample, "placed"],
    ["置き直す操作", moveOperationExample, "placed"],
    ["戻す操作", returnOperationExample, "returned"],
  ] as const;

  test.each(cases)(
    "%sの例で、手がかりの示す手が、例の見せたい結果になること",
    (_, example, expected) => {
      const { operation } = play(example, example.action);

      expect(operation?.type).toBe(expected);
    },
  );

  test("完成の例を、手がかりのとおりに置くと完成すること", () => {
    const played = play(completionRuleExample, completionRuleExample.action);

    const solved = isTangramExampleSolved(played, completionRuleExample);

    expect(solved).toBe(true);
  });

  test("知らせることの無い操作では、盤面をそのまま返すこと", () => {
    const current = createTangramExampleBoard(fittingGap);

    const played = actOnTangramExample(current, fittingGap, {
      type: "drop",
      pieceIndex: fittingGap.action.pieceIndex,
      center: { x: 100, y: 100 },
    });

    expect(played).toBe(current);
  });
});

describe("判定と手がかり", () => {
  const tapSmall: TangramAction = { type: "tap", pieceIndex: 5 };

  const answerCases = [
    ["三角形のすき間の始め", fittingGap, [], "allowed"],
    [
      "三角形のすき間で、向きを変えた後",
      fittingGap,
      [{ type: "tap", pieceIndex: 2 }],
      "allowed",
    ],
    ["三角形のすき間に置いた後", fittingGap, [fittingGap.action], "done"],
    ["平行四辺形のすき間の始め", overlappingGap, [], "disallowed"],
    [
      "平行四辺形のすき間で、隣のピースを手元に戻した後",
      overlappingGap,
      [tapSmall],
      "allowed",
    ],
  ] as const;

  test.each(answerCases)(
    "%sに、今の盤面で入るかを答えること",
    (_, example, actions, expected) => {
      const answer = judgeTangramPiece(play(example, ...actions), example);

      expect(answer).toBe(expected);
    },
  );

  test("始めの形から変わると手がかりを消し、元の形に戻るとまた出すこと", () => {
    const moved = play(fittingGap, fittingGap.action);
    const returned = actOnTangramExample(moved, fittingGap, {
      type: "tap",
      pieceIndex: fittingGap.action.pieceIndex,
    });

    const hints = [createTangramExampleBoard(fittingGap), moved, returned].map(
      (current) => getTangramExampleHint(current, fittingGap),
    );

    expect(hints).toEqual([fittingGap.action, null, fittingGap.action]);
  });

  test("弾かれるとわけを言って手がかりを消し、つかみ直すとどちらも元に戻ること", () => {
    const rejected = play(overlappingGap, overlappingGap.action);
    const resumed = resumeTangramExample(rejected);

    const shown = [rejected, resumed].map((current) => [
      describeTangramExampleRejection(current),
      getTangramExampleHint(current, overlappingGap),
    ]);

    expect(shown).toEqual([
      ["ピースに重なった", null],
      [undefined, overlappingGap.action],
    ]);
    expect(hasTangramExampleChanged(rejected, overlappingGap)).toBe(false);
  });

  test("影に収まらない所で離すと、はみ出したと言うこと", () => {
    const rejected = play(sticksOut, sticksOut.action);

    const reason = describeTangramExampleRejection(rejected);

    expect(reason).toBe("影からはみ出した");
  });
});

describe("findTangramExampleSpot", () => {
  const [atCorner, alongSide] = snapOperationExamples;
  const cases = [
    ["置く前", atCorner, [], null],
    ["影の角に合わせた後", atCorner, [atCorner.action], "corner"],
    ["近くに角の無い縁へ運んだ後", alongSide, [alongSide.action], "side"],
    ["ほかのピースの角に合わせた後", fittingGap, [fittingGap.action], "corner"],
  ] as const;

  test.each(cases)(
    "%sに、合った所を返すこと",
    (_, example, actions, expected) => {
      const spot = findTangramExampleSpot(play(example, ...actions), example);

      expect(spot).toBe(expected);
    },
  );
});
