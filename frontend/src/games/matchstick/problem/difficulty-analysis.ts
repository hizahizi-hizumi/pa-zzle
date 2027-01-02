import {
  listLenientMatchstickSolutions,
  listPlainMatchstickEquations,
  listReadableMatchstickEquations,
} from "@/games/matchstick/problem/generation/readable-equations";
import {
  type CalculatedEnd,
  canBalanceByDigitCounts,
  canBalanceByTens,
  countCalculationsByChanges,
  countCalculationsInAnyOrder,
  countChangedCharacters,
} from "@/games/matchstick/problem/generation/reading-model";
import type { MatchstickProblem } from "@/games/matchstick/problem/problem";
import { countMissingMatchsticks } from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  isCorrectMatchstickEquation,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import type { MatchstickMoveLimit } from "@/games/matchstick/puzzle/moves";

/** 記号の変わり方。`equals-position` は「＝」の場所が変わる。`operator` は「＝」の場所を変えずに「＋」と「−」が変わる。 */
export type MatchstickOperatorChange = "none" | "operator" | "equals-position";

/** 直しても考えた気がしない答えの形。 */
export type MatchstickPlainAnswer =
  | "zero-term"
  | "same-number-on-both-sides"
  | "added-and-subtracted";

export type MatchstickDifficultyFeatures = {
  moveLimit: MatchstickMoveLimit;
  /** 始めの式と答えの式で違う字の数。 */
  changedCharacterCount: number;
  operatorChange: MatchstickOperatorChange;
  /** ちょうど `moveLimit` 本を動かして書ける式の数。計算が合うかは問わない。 */
  readableEquationCount: number;
  /**
   * 棒の数・けた数・十の位のどれを見ても捨てられない式を、1つずつ計算で確かめるとき、答えに当たるまでに計算する数の平均。0.5 きざみ。
   * 変わる字が少ない組から順に確かめるのと、順を気にせずに確かめるのの、少なく済む方。
   */
  calculationCount: number;
  /** `calculationCount` のうち、変わる字の左端か右端のどちらを計算で出すかを決めて数えたもの。 */
  calculationCountByEnd: Readonly<Record<CalculatedEnd, number>>;
  /** 十の位で絞ることに気づかず、変わる字が少ない組から順に確かめる人の、計算する数の平均。 */
  unfilteredCalculationCount: number;
  /** 読める式を順に試すときの回数の平均が、`calculationCount` の何倍か。1に近いと、考えても試しても同じ。 */
  readingGain: number;
  plainAnswer: MatchstickPlainAnswer | null;
};

export type MatchstickInvalidReason =
  | "already-correct"
  | "solvable-with-fewer-moves"
  | "no-answer"
  | "several-answers"
  | "zero-led-answer"
  /** ふつうと違う形の数字を使わないと書けない。 */
  | "variant-shape-answer"
  /** アプリが認めない読み方なら、別の答えがある。 */
  | "other-reading";

export type MatchstickDifficultyAnalysis =
  | {
      status: "analyzed";
      answerEquation: string;
      features: MatchstickDifficultyFeatures;
    }
  | { status: "invalid"; reason: MatchstickInvalidReason };

/** `05` を5と読む人にとっての答えも数えるので、0で始まる数を認めて計算する。 */
function isCorrectWithLeadingZeros(equation: string): boolean {
  return isCorrectMatchstickEquation(equation.replace(/(?<!\d)0+(?=\d)/g, ""));
}

function listSignedTerms(side: string): string[] {
  return (side.match(/[+-]?\d+/g) ?? []).map((term) => term.replace(/^\+/, ""));
}

function findPlainAnswer(answerEquation: string): MatchstickPlainAnswer | null {
  const [left = [], right = []] = answerEquation
    .split("=")
    .map(listSignedTerms);
  if ([...left, ...right].some((term) => Number(term) === 0)) {
    return "zero-term";
  }
  if (left.some((term) => right.includes(term))) {
    return "same-number-on-both-sides";
  }
  return [left, right].some((terms) =>
    terms.some((term) => terms.includes(`-${term}`)),
  )
    ? "added-and-subtracted"
    : null;
}

function readOperatorChange(
  startEquation: string,
  answerEquation: string,
): MatchstickOperatorChange {
  const [start, answer] = [startEquation, answerEquation].map((equation) =>
    equation.replace(/\d/g, ""),
  ) as [string, string];
  if (start === answer) {
    return "none";
  }
  return start.indexOf("=") === answer.indexOf("=")
    ? "operator"
    : "equals-position";
}

function measureFeatures(
  startEquation: string,
  answerEquation: string,
  moveLimit: MatchstickMoveLimit,
  readableEquations: readonly string[],
): MatchstickDifficultyFeatures {
  const changedCharacterCount = countChangedCharacters(
    startEquation,
    answerEquation,
  );
  const possibleEquations = listPlainMatchstickEquations(
    startEquation,
    moveLimit,
  ).filter(canBalanceByDigitCounts);
  const narrowedEquations = possibleEquations.filter(canBalanceByTens);
  function countByChanges(
    equations: readonly string[],
    calculatedEnd: CalculatedEnd,
  ): number {
    return countCalculationsByChanges(
      startEquation,
      equations,
      changedCharacterCount,
      calculatedEnd,
    );
  }
  function countNarrowed(calculatedEnd: CalculatedEnd): number {
    return Math.min(
      countByChanges(narrowedEquations, calculatedEnd),
      countCalculationsInAnyOrder(
        startEquation,
        narrowedEquations,
        calculatedEnd,
      ),
    );
  }
  const calculationCountByEnd = {
    first: countNarrowed("first"),
    last: countNarrowed("last"),
  };
  const calculationCount = Math.min(
    calculationCountByEnd.first,
    calculationCountByEnd.last,
  );
  return {
    moveLimit,
    changedCharacterCount,
    operatorChange: readOperatorChange(startEquation, answerEquation),
    readableEquationCount: readableEquations.length,
    calculationCount,
    calculationCountByEnd,
    unfilteredCalculationCount: Math.min(
      countByChanges(possibleEquations, "first"),
      countByChanges(possibleEquations, "last"),
    ),
    readingGain: (readableEquations.length + 1) / 2 / calculationCount,
    plainAnswer: findPlainAnswer(answerEquation),
  };
}

function canWriteInPlainShapes(
  startEquation: string,
  answerEquation: string,
  moveLimit: number,
): boolean {
  const start = createMatchstickBoard(startEquation);
  const answer = createMatchstickBoard(answerEquation);
  return (
    countMissingMatchsticks(start, answer) === moveLimit &&
    countMissingMatchsticks(answer, start) === moveLimit
  );
}

/** 動かせる本数で書ける式を全部並べて調べるので、評価できない問題は無い。 */
export function analyzeMatchstickDifficulty({
  startBoard,
  moveLimit,
}: MatchstickProblem): MatchstickDifficultyAnalysis {
  const startEquation = readMatchstickEquation(startBoard);
  if (startEquation === null) {
    throw new RangeError("Matchstick problem must start with an equation");
  }
  if (isCorrectWithLeadingZeros(startEquation)) {
    return { status: "invalid", reason: "already-correct" };
  }
  const readable = listReadableMatchstickEquations(startEquation, moveLimit);
  const equations = readable.at(-1) ?? [];
  if (readable.slice(0, -1).flat().some(isCorrectWithLeadingZeros)) {
    return { status: "invalid", reason: "solvable-with-fewer-moves" };
  }
  const answers = equations.filter(isCorrectWithLeadingZeros);
  const [answerEquation] = answers;
  if (answerEquation === undefined) {
    return { status: "invalid", reason: "no-answer" };
  }
  if (answers.length > 1) {
    return { status: "invalid", reason: "several-answers" };
  }
  if (!isCorrectMatchstickEquation(answerEquation)) {
    return { status: "invalid", reason: "zero-led-answer" };
  }
  if (!canWriteInPlainShapes(startEquation, answerEquation, moveLimit)) {
    return { status: "invalid", reason: "variant-shape-answer" };
  }
  if (listLenientMatchstickSolutions(startEquation, moveLimit).size > 1) {
    return { status: "invalid", reason: "other-reading" };
  }
  return {
    status: "analyzed",
    answerEquation,
    features: measureFeatures(
      startEquation,
      answerEquation,
      moveLimit,
      equations,
    ),
  };
}
