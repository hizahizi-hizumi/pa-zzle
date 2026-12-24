import type {
  Make24Formula,
  Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import { make24GuideExampleProblems } from "@/games/make-24/tutorial/guide-examples";

/**
 * 例の下に添える判定。
 * - `target`: 24ができたか。
 * - `last-calculation`: 最後にした計算も添える。
 * - `zero-division`: 0で割っていることを、例が教えるルールのわけとして添える。
 */
export type Make24ExampleCaption =
  | "target"
  | "last-calculation"
  | "zero-division";

export type Make24HowToPlayExample = {
  label: string;
  numbers: readonly number[];
  formula: Make24Formula;
  /** 例が見せる手で、順に目指す式。 */
  goals: readonly (readonly Make24FormulaToken[])[];
  caption?: Make24ExampleCaption;
};

type ExampleDefinition = Pick<Make24HowToPlayExample, "label" | "caption"> &
  Pick<Make24Formula, "awaitsClose"> & {
    problem: { numbers: readonly number[] };
    /** 始まりの式。`|` は入力位置で、無ければ末尾にする。 */
    start: string;
    goals: readonly string[];
  };

function defineExample({
  problem: { numbers },
  start,
  awaitsClose,
  goals,
  ...rest
}: ExampleDefinition): Make24HowToPlayExample {
  function parse(text: string): Make24FormulaToken[] {
    return parseMake24FormulaText(text, numbers);
  }
  const [beforeCaret = "", afterCaret = ""] = start.split("|");
  return {
    ...rest,
    numbers,
    formula: {
      tokens: parse(`${beforeCaret} ${afterCaret}`),
      caret: parse(beforeCaret).length,
      awaitsClose,
    },
    goals: goals.map(parse),
  };
}

const { target, precedence, parentheses, fraction, zero, write } =
  make24GuideExampleProblems;

export const targetExample = defineExample({
  label: "4つの数を全部使う例",
  problem: target,
  start: "3×8",
  goals: ["3×8+1−1"],
  caption: "target",
});

export const precedenceExample = defineExample({
  label: "掛け算を先に計算する例",
  problem: precedence,
  start: "5×6−2",
  goals: ["5×6−2×3"],
  caption: "last-calculation",
});

export const parenthesesExample = defineExample({
  label: "かっこの中を先に計算する例",
  problem: parentheses,
  start: "5+5÷5×4",
  goals: ["(5+5÷5)×4"],
  caption: "last-calculation",
});

export const negativeExample = defineExample({
  label: "途中の答えがマイナスになる例",
  problem: parentheses,
  start: "4−5+5",
  goals: ["4−5+5×5"],
  caption: "last-calculation",
});

export const fractionExample = defineExample({
  label: "途中の答えが分数になる例",
  problem: fraction,
  start: "4×12×(2",
  goals: ["4×12×(2÷4)"],
  caption: "last-calculation",
});

export const zeroExample = defineExample({
  label: "0で割る例",
  problem: zero,
  start: "3×8÷(5−5)",
  goals: ["3×8+(5−5)"],
  caption: "zero-division",
});

export const writeExample = defineExample({
  label: "式を書く例",
  problem: write,
  start: "12+8",
  goals: ["12+8+3+1"],
});

export const orderExample = defineExample({
  label: "数の次に記号を入れる例",
  problem: target,
  start: "3×8+1",
  goals: ["3×8+1−1"],
});

export const closeExample = defineExample({
  label: "最後の閉じかっこが入る例",
  problem: parentheses,
  start: "4×(5+5−",
  goals: ["4×(5+5−5", "4×(5+5÷5"],
});

export const insertExample = defineExample({
  label: "式の途中に入れる例",
  problem: precedence,
  start: "5×2",
  goals: ["5×6−2", "5×6−2×3"],
});

export const replaceExample = defineExample({
  label: "記号を替える例",
  problem: precedence,
  start: "5×6+2×3",
  goals: ["5×6−2×3"],
});

export const deleteExample = defineExample({
  label: "1つ消す例",
  problem: write,
  start: "8×12÷3",
  goals: ["8×12÷", "8×12÷(1+3)"],
});

export const flawedExample = defineExample({
  label: "記号が足りない例",
  problem: write,
  start: "8×12÷(1|3)",
  goals: ["8×12÷(1+3)"],
});

export const awaitingCloseExample = defineExample({
  label: "閉じかっこを待っている例",
  problem: parentheses,
  start: "(|5+5÷5×4",
  awaitsClose: true,
  goals: ["(5+5÷5)×4"],
});
