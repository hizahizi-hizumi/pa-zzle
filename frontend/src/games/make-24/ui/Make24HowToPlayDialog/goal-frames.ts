import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import { make24GuideExampleProblems } from "@/games/make-24/tutorial/guide-examples";

export const goalNumbers = make24GuideExampleProblems.goal.numbers;

const goalTokens = parseMake24FormulaText("(7−1)×(12−8", goalNumbers);
const startTokens = parseMake24FormulaText("(7−1)×(", goalNumbers);

/** 途中まで書いてある所から、残りを1つずつ押して24になるまでの式。 */
export const goalFrames: readonly Make24Formula[] = Array.from(
  { length: goalTokens.length - startTokens.length + 1 },
  (_, pressCount) => {
    const caret = startTokens.length + pressCount;
    return { tokens: goalTokens.slice(0, caret), caret };
  },
);
