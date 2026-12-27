import { isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import {
  type ReflectionDifficulty,
  type ReflectionDifficultyAssessment,
  reflectionLevelCombinations,
} from "@/games/reflection/difficulty";
import {
  isCurrentReflectionProblemIdentity,
  type ReflectionProblemIdentity,
} from "@/games/reflection/problem/problem";
import type {
  ReflectionPooledProblem,
  ReflectionProblemPoolReference,
} from "@/games/reflection/problem/problem-pool";
import { restoreReflectionProblem } from "@/games/reflection/problem-selection";

type ReflectionDiagnosticAssessment = Extract<
  ReflectionDifficultyAssessment,
  { status: "classified" }
>;

/** 問題集は生成時の分析と `bun run --cwd problem-pools generate reflection --verify` で分類を確かめるため、診断で再分析しない。 */
function assessPooledProblem(
  poolReference: ReflectionProblemPoolReference,
): ReflectionDiagnosticAssessment {
  const difficulty = parseDifficultyLevel(
    poolReference.problemId.split("-")[0],
  );
  if (difficulty === undefined) {
    throw new Error(
      `Invalid Reflection pool problem id: ${poolReference.problemId}`,
    );
  }
  return {
    status: "classified",
    difficulty,
    reasoningLevel: reflectionLevelCombinations[difficulty].reasoningLevel,
  };
}

export type ReflectionDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "reflection",
  ReflectionDifficulty,
  ReflectionProblemIdentity
> & {
  problemPool: ReflectionProblemPoolReference;
  difficultyAssessment: ReflectionDiagnosticAssessment;
};

function isProblemPoolReference(
  value: unknown,
): value is ReflectionProblemPoolReference {
  return (
    isRecordObject(value) &&
    typeof value.poolVersion === "string" &&
    typeof value.problemId === "string"
  );
}

function isDifficultyAssessment(
  value: unknown,
): value is ReflectionDiagnosticAssessment {
  return (
    isRecordObject(value) &&
    value.status === "classified" &&
    typeof value.difficulty === "string" &&
    parseDifficultyLevel(value.difficulty) !== undefined &&
    typeof value.reasoningLevel === "number"
  );
}

const reflectionDiagnosticFormat: InternalDiagnosticFormat<ReflectionDiagnosticSnapshot> =
  {
    game: "reflection",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentReflectionProblemIdentity,
    readDetails({ problemPool, difficultyAssessment }) {
      return isProblemPoolReference(problemPool) &&
        isDifficultyAssessment(difficultyAssessment)
        ? { problemPool, difficultyAssessment }
        : undefined;
    },
  };

export function createReflectionDiagnosticSnapshot({
  poolReference,
  ...input
}: {
  difficulty: ReflectionDifficulty;
  problemIdentity: ReflectionProblemIdentity;
  poolReference: ReflectionProblemPoolReference;
  buildRevision: string | null;
}): ReflectionDiagnosticSnapshot {
  return {
    ...createInternalDiagnosticSnapshot(reflectionDiagnosticFormat, input),
    problemPool: { ...poolReference },
    difficultyAssessment: assessPooledProblem(poolReference),
  };
}

function parseReflectionDiagnosticSnapshot(
  serialized: string,
): ReflectionDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    reflectionDiagnosticFormat,
  );
}

function restoreReflectionProblemFromDiagnosticSnapshot(
  snapshot: ReflectionDiagnosticSnapshot,
): ReflectionPooledProblem | null {
  return restoreReflectionProblem(snapshot.problemIdentity);
}

export const _private = {
  parseReflectionDiagnosticSnapshot,
  restoreReflectionProblemFromDiagnosticSnapshot,
};
