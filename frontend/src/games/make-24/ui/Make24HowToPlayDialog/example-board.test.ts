import type { Make24Selection } from "@/games/make-24/play/press";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import {
  describeMake24ExampleMove,
  findMake24ExampleHint,
  judgeMake24Example,
  listMake24PairEquations,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-board";
import {
  combineExampleCards,
  type Make24HowToPlayExample,
  orderExamples,
  pressExample,
  stuckExample,
  targetExample,
  valueExamples,
  zeroExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";

function judgeAfter(
  example: Make24HowToPlayExample,
  performed: readonly Make24Combination[],
) {
  const last = performed.at(-1);
  const judgement = judgeMake24Example(example, {
    cards: combineExampleCards(example.cards, performed),
    attempt: last
      ? {
          cards: combineExampleCards(example.cards, performed.slice(0, -1)),
          combination: last,
        }
      : null,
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

describe("describeMake24ExampleMove", () => {
  const [subtractExample, reversedExample] = orderExamples;

  test.each([
    {
      name: "30から6を引く例",
      example: subtractExample!,
      expected: "30−6 = 24",
    },
    {
      name: "6から30を引く例",
      example: reversedExample!,
      expected: "6−30 = −24",
    },
  ])(
    "$nameは、触る前と見せる手を打った後で、同じ式と答えにすること",
    ({ example, expected }) => {
      const [combination] = example.moves;
      const before = describeMake24ExampleMove(example, null);
      const after = describeMake24ExampleMove(example, {
        cards: example.cards,
        combination: combination!,
      });

      expect(before.equation).toBe(expected);
      expect(after.equation).toBe(expected);
    },
  );
});

test("2枚で試せる手の式を、順と記号の組ごとに出すこと", () => {
  const equations = listMake24PairEquations(orderExamples[0]!.cards);

  expect(equations).toEqual([
    "30+6 = 36",
    "30−6 = 24",
    "30×6 = 180",
    "30÷6 = 5",
    "6+30 = 36",
    "6−30 = −24",
    "6×30 = 180",
    "6÷30 = 1/5",
  ]);
});

describe("judgeMake24Example", () => {
  const [negativeExample, fractionExample] = valueExamples;

  test.each([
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
    "$nameは、触る前と見せる手を打った後で、同じ式を計算できると答えること",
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
      label: "8÷0",
      ruleReason: "0では割れない",
    });
  });

  test.each([
    { firstIndex: 3, operator: "add", secondIndex: 2, label: "8+0 = 8" },
    { firstIndex: 3, operator: "subtract", secondIndex: 2, label: "8−0 = 8" },
    { firstIndex: 3, operator: "multiply", secondIndex: 2, label: "8×0 = 0" },
    { firstIndex: 2, operator: "divide", secondIndex: 3, label: "0÷8 = 0" },
  ] as const)(
    "0を使う計算でも $label は、計算できると答えること",
    ({ label, ...combination }) => {
      const judgement = judgeAfter(zeroExample, [combination]);

      expect(judgement).toEqual({ verdict: "allowed", label });
    },
  );

  test("24にならない手を打っても、計算できると答え、右のマイナスを括弧で囲むこと", () => {
    const judgement = judgeAfter(negativeExample!, [
      { firstIndex: 1, operator: "subtract", secondIndex: 0 },
    ]);

    expect(judgement).toEqual({ verdict: "allowed", label: "25−(−1) = 26" });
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
  function findHint(
    example: Make24HowToPlayExample,
    performed: readonly Make24Combination[],
    selection: Make24Selection | null,
  ) {
    return findMake24ExampleHint(example, {
      cards: combineExampleCards(example.cards, performed),
      performed: [...(example.past?.performed ?? []), ...performed],
      selection,
    });
  }

  const [firstMove] = targetExample.moves;

  test.each([
    {
      name: "何も選んでいない",
      selection: null,
      expected: { kind: "card", index: 0 },
    },
    {
      name: "別の数を選んだ",
      selection: { cardIndex: 3, operator: null },
      expected: { kind: "card", index: 0 },
    },
    {
      name: "見せる数を選んだ",
      selection: { cardIndex: 0, operator: null },
      expected: { kind: "operator", index: 1 },
    },
    {
      name: "見せる数と別の記号を選んだ",
      selection: { cardIndex: 0, operator: "add" },
      expected: { kind: "operator", index: 1 },
    },
    {
      name: "見せる数と記号を選んだ",
      selection: { cardIndex: 0, operator: "subtract" },
      expected: { kind: "card", index: 1 },
    },
    {
      name: "別の数と記号を選んだ",
      selection: { cardIndex: 3, operator: "subtract" },
      expected: null,
    },
  ] as const)("$nameとき、次に押す所を返すこと", ({ selection, expected }) => {
    const hint = findHint(targetExample, [], selection);

    expect(hint).toEqual(expected);
  });

  test("1手を打つと、選ばれたままの数に続ける記号を返すこと", () => {
    const hint = findHint(targetExample, [firstMove!], {
      cardIndex: 1,
      operator: null,
    });

    expect(hint).toEqual({ kind: "operator", index: 0 });
  });

  test("見せる手と違う手を打った後は、手がかりを出さないこと", () => {
    const hint = findHint(
      targetExample,
      [{ firstIndex: 0, operator: "add", secondIndex: 1 }],
      null,
    );

    expect(hint).toBeNull();
  });

  test("待ったのある例で24でない1つが残ると、待ったを返すこと", () => {
    const hint = findHint(stuckExample, [], null);

    expect(hint).toEqual({ kind: "undo" });
  });
});
