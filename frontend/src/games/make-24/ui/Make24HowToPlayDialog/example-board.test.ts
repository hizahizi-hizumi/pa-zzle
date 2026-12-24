import { editMake24Formula } from "@/games/make-24/puzzle/formula";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import {
  advanceMake24ExampleGoal,
  findMake24ExampleHint,
  isMake24ExampleSolved,
  judgeMake24Example,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-board";
import {
  awaitingCloseExample,
  closeExample,
  deleteExample,
  flawedExample,
  fractionExample,
  insertExample,
  type Make24HowToPlayExample,
  negativeExample,
  orderExample,
  parenthesesExample,
  precedenceExample,
  replaceExample,
  targetExample,
  writeExample,
  zeroExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";

function write(text: string, awaitsClose = false) {
  const tokens = parseMake24FormulaText(text);
  return { tokens, caret: tokens.length, awaitsClose };
}

/** 手がかりが無くなるまで、示された所を順に押した式。 */
function followHints(example: Make24HowToPlayExample) {
  let { formula } = example;
  let goalIndex = 0;
  for (let count = 0; count < 30; count += 1) {
    const hint = findMake24ExampleHint(example, goalIndex, formula);
    if (!hint) {
      break;
    }
    formula = editMake24Formula(formula, hint);
    goalIndex = advanceMake24ExampleGoal(example, goalIndex, formula);
  }
  return formula;
}

describe("findMake24ExampleHint", () => {
  test.each([
    targetExample,
    precedenceExample,
    parenthesesExample,
    negativeExample,
    fractionExample,
    zeroExample,
    writeExample,
    orderExample,
    closeExample,
    insertExample,
    replaceExample,
    deleteExample,
    flawedExample,
    awaitingCloseExample,
  ])("$label は、手がかりどおりに押すと24になること", (example) => {
    const formula = followHints(example);

    expect(isMake24ExampleSolved(formula)).toBe(true);
  });

  test("示したのと別のボタンの、同じ値の数を押しても、24になるまで続きを示すこと", () => {
    const [first, second] = targetExample.goals[0]!.filter(
      (token) => token.kind === "number" && token.value === 1,
    );
    const formula = {
      tokens: [
        ...targetExample.formula.tokens,
        { kind: "operator" as const, operator: "add" as const },
        second!,
      ],
      caret: 5,
    };

    const followed = followHints({ ...targetExample, formula });

    expect(followed.tokens.at(-1)).toEqual(first);
    expect(isMake24ExampleSolved(followed)).toBe(true);
  });
});

describe("judgeMake24Example", () => {
  test.each([
    {
      name: "4つの数を使う例の始まり",
      caption: "target",
      formula: targetExample.formula,
      expected: { verdict: "incomplete", ruleReason: "まだ数が2つ残っている" },
    },
    {
      name: "掛け算を先に計算する例の始まり",
      caption: "last-calculation",
      formula: precedenceExample.formula,
      expected: { verdict: "incomplete", ruleReason: "まだ数が1つ残っている" },
    },
    {
      name: "マイナスの例の始まり",
      caption: "last-calculation",
      formula: negativeExample.formula,
      expected: { verdict: "incomplete", ruleReason: "まだ数が1つ残っている" },
    },
    {
      name: "分数の例の始まり",
      caption: "last-calculation",
      formula: fractionExample.formula,
      expected: { verdict: "incomplete", ruleReason: "まだ数が1つ残っている" },
    },
    {
      name: "24でない式",
      caption: "last-calculation",
      formula: parenthesesExample.formula,
      expected: { verdict: "disallowed", ruleReason: "5+4 = 9" },
    },
    {
      name: "24になる式",
      caption: "last-calculation",
      formula: write("5×6−2×3"),
      expected: { verdict: "allowed", ruleReason: "30−6 = 24" },
    },
    {
      name: "途中の答えが分数の式",
      caption: "last-calculation",
      formula: write("4×12×(2÷4"),
      expected: { verdict: "allowed", ruleReason: "48×1/2 = 24" },
    },
    {
      name: "かっこを閉じる所を選んでいる式",
      caption: "last-calculation",
      formula: write("(5+5÷5×4", true),
      expected: {
        verdict: "incomplete",
        ruleReason: "かっこを閉じる所がまだ",
      },
    },
    {
      name: "形の整わない式",
      caption: "target",
      formula: write("3×8+1 1"),
      expected: { verdict: "incomplete", reason: "式にならない所がある" },
    },
    {
      name: "0で割る例の始まり",
      caption: "zero-division",
      formula: zeroExample.formula,
      expected: {
        verdict: "disallowed",
        labels: { allowed: "24ができた", disallowed: "答えが出ない" },
        ruleReason: "0で割っている",
      },
    },
    {
      name: "マイナスの数を掛ける式",
      caption: "last-calculation",
      formula: write("4×12×(2−4)"),
      expected: { verdict: "disallowed", ruleReason: "48×(−2) = −96" },
    },
    {
      name: "分数で割る式",
      caption: "last-calculation",
      formula: write("4×12÷(2÷4)"),
      expected: { verdict: "disallowed", ruleReason: "48÷(1/2) = 96" },
    },
  ] as const)(
    "$name の判定とわけを返すこと",
    ({ caption, formula, expected }) => {
      const judgement = judgeMake24Example(caption, formula);

      expect(judgement).toMatchObject(expected);
    },
  );
});
