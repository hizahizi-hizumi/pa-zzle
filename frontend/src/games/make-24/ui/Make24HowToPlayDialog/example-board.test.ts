import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import {
  findMake24ExampleHint,
  judgeMake24Example,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-board";
import {
  combineExampleCards,
  type Make24HowToPlayExample,
  orderExamples,
  pressExample,
  targetExample,
  valueExamples,
  zeroExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";

function judgeAfter(
  example: Make24HowToPlayExample,
  performed: readonly Make24Combination[],
) {
  const judgement = judgeMake24Example(example, {
    cards: combineExampleCards(example.cards, performed),
    performed,
    dividedByZero: false,
  });
  return (
    judgement && {
      verdict: judgement.verdict,
      label:
        judgement.verdict === "incomplete"
          ? null
          : judgement.labels[judgement.verdict],
      ruleReason: judgement.ruleReason,
    }
  );
}

describe("judgeMake24Example", () => {
  const [subtractExample, reversedExample] = orderExamples;
  const [negativeExample, fractionExample] = valueExamples;

  test.each([
    {
      name: "30から6を引く例",
      example: subtractExample!,
      expected: { verdict: "allowed", label: "30−6 = 24" },
    },
    {
      name: "6から30を引く例",
      example: reversedExample!,
      expected: {
        verdict: "disallowed",
        label: "6−30 = −24",
        ruleReason: "24にならない",
      },
    },
    {
      name: "マイナスの例",
      example: negativeExample!,
      expected: { verdict: "allowed", label: "−1+25 = 24" },
    },
    {
      name: "分数の例",
      example: fractionExample!,
      expected: { verdict: "allowed", label: "1/2×48 = 24" },
    },
  ])(
    "$nameは、触る前と見せる手を打った後で、同じ式と答えにすること",
    ({ example, expected }) => {
      const before = judgeAfter(example, []);
      const after = judgeAfter(example, example.moves);

      expect(before).toEqual(expected);
      expect(after).toEqual(expected);
    },
  );

  test("0で割る例は、答えの無い式と、割れないわけにすること", () => {
    const judgement = judgeAfter(zeroExample, []);

    expect(judgement).toEqual({
      verdict: "disallowed",
      label: "24÷0",
      ruleReason: "0では割れない",
    });
  });

  test("見せる手と違う手を打つと、その手の式と答えにすること", () => {
    const judgement = judgeAfter(negativeExample!, [
      { firstIndex: 1, operator: "subtract", secondIndex: 0 },
    ]);

    expect(judgement).toEqual({
      verdict: "disallowed",
      label: "25−(−1) = 26",
      ruleReason: "24にならない",
    });
  });

  test("分数で割る式は、分数を括弧で囲むこと", () => {
    const judgement = judgeAfter(fractionExample!, [
      { firstIndex: 1, operator: "divide", secondIndex: 0 },
    ]);

    expect(judgement?.label).toBe("48÷(1/2) = 96");
  });

  test.each([
    {
      name: "触る前",
      performed: [],
      expected: {
        verdict: "incomplete",
        label: null,
        ruleReason: "まだ数が3つ残っている",
      },
    },
    {
      name: "見せる手を全部打った後",
      performed: targetExample.moves,
      expected: { verdict: "allowed", label: "24ができた" },
    },
    {
      name: "24でない1つが残った後",
      performed: [
        { firstIndex: 0, operator: "add", secondIndex: 1 },
        { firstIndex: 1, operator: "add", secondIndex: 3 },
      ],
      expected: { verdict: "disallowed", label: "24ではない" },
    },
  ] as const)(
    "全部の数を使う例は、$nameに、24ができたかを今の盤面から答えること",
    ({ performed, expected }) => {
      const judgement = judgeAfter(targetExample, performed);

      expect(judgement).toEqual(expected);
    },
  );

  test("操作の例には、言葉を添えないこと", () => {
    const judgement = judgeAfter(pressExample, []);

    expect(judgement).toBeNull();
  });
});

describe("findMake24ExampleHint", () => {
  const [firstMove] = pressExample.moves;

  test.each([
    {
      name: "何も選んでいない",
      selection: null,
      expected: { kind: "card", index: 3 },
    },
    {
      name: "別の数を選んだ",
      selection: { cardIndex: 0, operator: null },
      expected: { kind: "card", index: 3 },
    },
    {
      name: "見せる数を選んだ",
      selection: { cardIndex: 3, operator: null },
      expected: { kind: "operator", index: 1 },
    },
    {
      name: "見せる数と別の記号を選んだ",
      selection: { cardIndex: 3, operator: "add" },
      expected: { kind: "operator", index: 1 },
    },
    {
      name: "見せる数と記号を選んだ",
      selection: { cardIndex: 3, operator: "subtract" },
      expected: { kind: "card", index: 2 },
    },
    {
      name: "別の数と記号を選んだ",
      selection: { cardIndex: 0, operator: "subtract" },
      expected: null,
    },
  ] as const)("$nameとき、次に押す所を返すこと", ({ selection, expected }) => {
    const hint = findMake24ExampleHint(pressExample, [], selection);

    expect(hint).toEqual(expected);
  });

  test("1手を打つと、選ばれたままの数に続ける記号を返すこと", () => {
    const hint = findMake24ExampleHint(pressExample, [firstMove!], {
      cardIndex: 2,
      operator: null,
    });

    expect(hint).toEqual({ kind: "operator", index: 0 });
  });

  test("見せる手と違う手を打った後は、手がかりを出さないこと", () => {
    const hint = findMake24ExampleHint(
      pressExample,
      [{ firstIndex: 0, operator: "add", secondIndex: 1 }],
      null,
    );

    expect(hint).toBeNull();
  });
});
