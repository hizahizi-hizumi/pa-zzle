import {
  isNonNegativeFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import {
  assessHitofudePuzzleDifficulty,
  type HitofudePuzzleDifficulty,
  type HitofudePuzzleDifficultyAssessment,
} from "@/games/hitofude-puzzle/difficulty";
import {
  analyzeHitofudePuzzleDifficulty,
  type HitofudePuzzleDifficultyAnalysis,
  searchHitofudePuzzleSolutionsForAnalysis,
} from "@/games/hitofude-puzzle/problem/difficulty-analysis";
import type { HitofudePuzzleSolutionSearchResult } from "@/games/hitofude-puzzle/problem/generation/solver";
import { measureHitofudePuzzleStraightRatio } from "@/games/hitofude-puzzle/problem/generation/straightness";
import { getHitofudePuzzleSymmetryKey } from "@/games/hitofude-puzzle/problem/generation/symmetry";
import {
  type HitofudePuzzleProblem,
  type HitofudePuzzleProblemIdentity,
  isCurrentHitofudePuzzleProblemIdentity,
} from "@/games/hitofude-puzzle/problem/problem";
import type { HitofudePuzzlePooledProblem } from "@/games/hitofude-puzzle/problem/problem-pool";
import { restoreHitofudePuzzleProblem } from "@/games/hitofude-puzzle/problem-selection";

type HitofudePuzzleUniquenessCheck = Pick<
  HitofudePuzzleSolutionSearchResult,
  "status" | "solutionCount" | "searchStepCount"
>;

export type HitofudePuzzleDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "hitofude-puzzle",
  HitofudePuzzleDifficulty,
  HitofudePuzzleProblemIdentity
> & {
  symmetryKey: string;
  uniqueness: HitofudePuzzleUniquenessCheck;
  solution: readonly number[] | null;
  straightRatio: number | null;
  difficultyAnalysis: HitofudePuzzleDifficultyAnalysis;
  difficultyAssessment: HitofudePuzzleDifficultyAssessment;
};

function isUniquenessCheck(
  value: unknown,
): value is HitofudePuzzleUniquenessCheck {
  return (
    isRecordObject(value) &&
    (value.status === "complete" || value.status === "search-limit-reached") &&
    isNonNegativeInteger(value.solutionCount) &&
    isNonNegativeInteger(value.searchStepCount)
  );
}

function isSolution(value: unknown): value is readonly number[] | null {
  return (
    value === null ||
    (Array.isArray(value) && value.every((cell) => isNonNegativeInteger(cell)))
  );
}

const hitofudePuzzleDiagnosticFormat: InternalDiagnosticFormat<HitofudePuzzleDiagnosticSnapshot> =
  {
    game: "hitofude-puzzle",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentHitofudePuzzleProblemIdentity,
    // 解・分析・分類は診断を開いたときの写しで、問題の再現には identity だけを使う。読み戻しでは形の大枠だけを確かめる。
    readDetails({
      symmetryKey,
      uniqueness,
      solution,
      straightRatio,
      difficultyAnalysis,
      difficultyAssessment,
    }) {
      return typeof symmetryKey === "string" &&
        isUniquenessCheck(uniqueness) &&
        isSolution(solution) &&
        (straightRatio === null || isNonNegativeFiniteNumber(straightRatio)) &&
        isRecordObject(difficultyAnalysis) &&
        typeof difficultyAnalysis.status === "string" &&
        isRecordObject(difficultyAnalysis.scale) &&
        isRecordObject(difficultyAssessment) &&
        typeof difficultyAssessment.status === "string"
        ? {
            symmetryKey,
            uniqueness,
            solution,
            straightRatio,
            difficultyAnalysis:
              difficultyAnalysis as HitofudePuzzleDifficultyAnalysis,
            difficultyAssessment:
              difficultyAssessment as HitofudePuzzleDifficultyAssessment,
          }
        : undefined;
    },
  };

// 診断を開いたときだけ問題を解き直し・分析し直す。
export function createHitofudePuzzleDiagnosticSnapshot({
  problem,
  ...input
}: {
  difficulty: HitofudePuzzleDifficulty;
  problemIdentity: HitofudePuzzleProblemIdentity;
  problem: HitofudePuzzleProblem;
  buildRevision: string | null;
}): HitofudePuzzleDiagnosticSnapshot {
  const solutionSearch = searchHitofudePuzzleSolutionsForAnalysis(problem);
  const { status, solutionCount, searchStepCount, firstSolutions } =
    solutionSearch;
  const solution =
    status === "complete" && solutionCount === 1
      ? [...firstSolutions[0]!]
      : null;
  const difficultyAnalysis = analyzeHitofudePuzzleDifficulty(
    problem,
    {},
    solutionSearch,
  );
  return {
    ...createInternalDiagnosticSnapshot(hitofudePuzzleDiagnosticFormat, input),
    symmetryKey: getHitofudePuzzleSymmetryKey(problem),
    uniqueness: { status, solutionCount, searchStepCount },
    solution,
    straightRatio: solution
      ? measureHitofudePuzzleStraightRatio(solution)
      : null,
    difficultyAnalysis: structuredClone(difficultyAnalysis),
    difficultyAssessment: assessHitofudePuzzleDifficulty(difficultyAnalysis),
  };
}

function parseHitofudePuzzleDiagnosticSnapshot(
  serialized: string,
): HitofudePuzzleDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    hitofudePuzzleDiagnosticFormat,
  );
}

function restoreHitofudePuzzleProblemFromDiagnosticSnapshot(
  snapshot: HitofudePuzzleDiagnosticSnapshot,
): HitofudePuzzlePooledProblem | null {
  return restoreHitofudePuzzleProblem(snapshot.problemIdentity);
}

export const _private = {
  parseHitofudePuzzleDiagnosticSnapshot,
  restoreHitofudePuzzleProblemFromDiagnosticSnapshot,
};
