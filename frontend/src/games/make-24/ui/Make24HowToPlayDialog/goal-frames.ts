import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import { make24GuideExampleProblems } from "@/games/make-24/tutorial/guide-examples";

export const goalNumbers = make24GuideExampleProblems.goal.numbers;

const goalTokens = parseMake24FormulaText("(7−1)×(12−8", goalNumbers);

/** 何も書いていない所から、1つずつ押して24になるまでの式。 */
export const goalFrames: readonly Make24Formula[] = [
  ...goalTokens.map((_, caret) => ({
    tokens: goalTokens.slice(0, caret),
    caret,
  })),
  { tokens: goalTokens, caret: goalTokens.length },
];
