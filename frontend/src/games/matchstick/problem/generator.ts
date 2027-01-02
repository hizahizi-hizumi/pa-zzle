import {
  assessMatchstickDifficulty,
  isSteadyMatchstickLevel,
  type MatchstickOutOfRangeReason,
} from "@/games/matchstick/difficulty";
import {
  analyzeMatchstickDifficulty,
  type MatchstickDifficultyAnalysis,
  type MatchstickInvalidReason,
} from "@/games/matchstick/problem/difficulty-analysis";
import type { MatchstickCandidate } from "@/games/matchstick/problem/generation/candidate";
import { findPreferredSwappedStart } from "@/games/matchstick/problem/generation/equation-similarity";
import {
  createMatchstickProblem,
  MATCHSTICK_GENERATOR_VERSION,
} from "@/games/matchstick/problem/problem";
import { isCorrectMatchstickEquation } from "@/games/matchstick/puzzle/equation";
import type { MatchstickMoveLimit } from "@/games/matchstick/puzzle/moves";

/** 式の並び。`d` は数字、`.` は「＋」か「−」。どれも、いちばん狭い画面で1行に収まる長さ。 */
export const matchstickEquationPatterns = [
  "d.d=d",
  "dd.d=d",
  "d.d=dd",
  "d.dd=d",
  "d.d.d=d",
  "d.d=d.d",
  "dd.d=dd",
  "d.dd=dd",
  "dd.dd=d",
] as const;

export type MatchstickEquationPattern =
  (typeof matchstickEquationPatterns)[number];

function listPatternCharacters(pattern: string, index: number): string[] {
  const character = pattern[index];
  if (character === "=") {
    return ["="];
  }
  if (character === ".") {
    return ["+", "-"];
  }
  const startsTwoDigitNumber =
    pattern[index - 1] !== "d" && pattern[index + 1] === "d";
  return [...(startsTwoDigitNumber ? "123456789" : "0123456789")];
}

/** 並びのとおりに書ける式のうち、計算の合わないものを全部、いつも同じ順に並べる。 */
export function listWrongMatchstickEquations(
  pattern: MatchstickEquationPattern,
): string[] {
  return [...pattern]
    .reduce<string[]>(
      (equations, _, index) =>
        equations.flatMap((equation) =>
          listPatternCharacters(pattern, index).map(
            (character) => equation + character,
          ),
        ),
      [""],
    )
    .filter((equation) => !isCorrectMatchstickEquation(equation));
}

export type MatchstickCandidateResult =
  | { status: "accepted"; candidate: MatchstickCandidate }
  | {
      status: "rejected";
      reason:
        | MatchstickInvalidReason
        | MatchstickOutOfRangeReason
        /** 足す2つの数を入れ替えただけの問題がある。 */
        | "swapped-twin";
    };

function analyzeStartEquation(
  startEquation: string,
  moveLimit: MatchstickMoveLimit,
): MatchstickDifficultyAnalysis {
  return analyzeMatchstickDifficulty(
    createMatchstickProblem({
      generatorVersion: MATCHSTICK_GENERATOR_VERSION,
      seed: startEquation,
      conditions: { moveLimit },
    }),
  );
}

export function evaluateMatchstickCandidate(
  startEquation: string,
  moveLimit: MatchstickMoveLimit,
): MatchstickCandidateResult {
  const analysis = analyzeStartEquation(startEquation, moveLimit);
  if (analysis.status === "invalid") {
    return { status: "rejected", reason: analysis.reason };
  }
  const assessment = assessMatchstickDifficulty(analysis);
  if (assessment.status !== "classified") {
    return { status: "rejected", reason: assessment.reason };
  }
  const { answerEquation } = analysis;
  const swappedStart = findPreferredSwappedStart({
    startEquation,
    answerEquation,
  });
  // 入れ替えた問題だけに、アプリが認めない読み方の答えがあることもあるので、成り立つかを調べてから外す。
  if (
    swappedStart !== null &&
    analyzeStartEquation(swappedStart, moveLimit).status === "analyzed"
  ) {
    return { status: "rejected", reason: "swapped-twin" };
  }
  const { difficulty, features } = assessment;
  return {
    status: "accepted",
    candidate: {
      startEquation,
      answerEquation,
      difficulty,
      features,
      steady: isSteadyMatchstickLevel(features),
    },
  };
}
