import {
  emptyMake24Formula,
  type Make24Formula,
  type Make24FormulaEdit,
} from "@/games/make-24/puzzle/formula";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import {
  countMake24FormulaEdits,
  findNextMake24FormulaEdit,
} from "@/games/make-24/tutorial/formula-guide";

const numbers = [1, 2, 4, 10];
const goal = parseMake24FormulaText("(10−2)×(4−1)", numbers);

function write(text: string, caret?: number): Make24Formula {
  const tokens = parseMake24FormulaText(text, numbers);
  return { tokens, caret: caret ?? tokens.length };
}

describe("findNextMake24FormulaEdit", () => {
  const cases: readonly (readonly [
    string,
    Make24Formula,
    Make24FormulaEdit | null,
  ])[] = [
    ["空の式", emptyMake24Formula, { type: "insert", token: { kind: "open" } }],
    ["前に字が足りない式", write("10−2"), { type: "move-caret", caret: 0 }],
    [
      "替える記号から離れた式",
      write("(10+2)×4"),
      { type: "move-caret", caret: 3 },
    ],
    [
      "替える記号の左に入力位置がある式",
      write("(10+2)×4", 2),
      { type: "insert", token: { kind: "operator", operator: "subtract" } },
    ],
    ["後で使う数を先に書いた式", write("(2−10", 2), { type: "delete" }],
    ["余分な字の続く式", write("(10−2)×(4−1))"), { type: "delete" }],
    ["目指す式", write("(10−2)×(4−1)"), null],
  ];

  test.each(cases)("%s の次の1回を返すこと", (_, formula, expected) => {
    const edit = findNextMake24FormulaEdit(formula, goal);

    expect(edit).toEqual(expected);
  });

  describe("同じ値の数が2つある場合", () => {
    const twinNumbers = [1, 1, 3, 8];
    const twinGoal = parseMake24FormulaText("3×8+1−1", twinNumbers);
    const [firstOne, secondOne] = twinGoal.filter(
      (token) => token.kind === "number" && token.value === 1,
    );
    const plusWritten = parseMake24FormulaText("3×8+", twinNumbers);

    test("示したのと別のボタンの数を入れても、続きの記号を返すこと", () => {
      const edit = findNextMake24FormulaEdit(
        { tokens: [...plusWritten, secondOne!], caret: 5 },
        twinGoal,
      );

      expect(edit).toEqual({
        type: "insert",
        token: { kind: "operator", operator: "subtract" },
      });
    });

    test("次に入れる数は、まだ残っているほうを返すこと", () => {
      const edit = findNextMake24FormulaEdit(
        {
          tokens: [
            ...plusWritten,
            secondOne!,
            { kind: "operator", operator: "subtract" },
          ],
          caret: 6,
        },
        twinGoal,
      );

      expect(edit).toEqual({ type: "insert", token: firstOne });
    });
  });
});

describe("countMake24FormulaEdits", () => {
  test.each([
    ["空の式", "", 11],
    ["数の順が違う式", "2−(1×10)+4", 22],
    ["かっこを4つ重ねた式", "((((1", 15],
    ["目指す式", "(10−2)×(4−1)", 0],
  ])("%s からでも、目指す式に届くまでの回数を返すこと", (_, text, count) => {
    const editCount = countMake24FormulaEdits(write(text), goal);

    expect(editCount).toBe(count);
  });
});
