import { isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import {
  assessIceFloorMazeDifficulty,
  type IceFloorMazeDifficulty,
  type IceFloorMazeDifficultyAssessment,
  isIceFloorMazeBoardShapeOfDifficulty,
} from "@/games/ice-floor-maze/difficulty";
import {
  analyzeIceFloorMazeDifficulty,
  type IceFloorMazeDifficultyAnalysis,
} from "@/games/ice-floor-maze/problem/difficulty-analysis";
import {
  type IceFloorMazeIdentifiedProblem,
  type IceFloorMazeProblemIdentity,
  isCurrentIceFloorMazeProblemIdentity,
  restoreIceFloorMazeProblem,
} from "@/games/ice-floor-maze/problem/problem";

export type IceFloorMazeDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "ice-floor-maze",
  IceFloorMazeDifficulty,
  IceFloorMazeProblemIdentity
> & {
  difficultyAssessment: IceFloorMazeDifficultyAssessment;
  difficultyAnalysis: IceFloorMazeDifficultyAnalysis;
};

const iceFloorMazeDiagnosticFormat: InternalDiagnosticFormat<IceFloorMazeDiagnosticSnapshot> =
  {
    game: "ice-floor-maze",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentIceFloorMazeProblemIdentity,
    // 問題は診断時の分類・特徴を再計算せず、identity だけで復元する。
    readDetails(
      { difficultyAssessment, difficultyAnalysis },
      { difficulty, problemIdentity },
    ) {
      return isIceFloorMazeBoardShapeOfDifficulty(
        problemIdentity.conditions,
        difficulty,
      ) &&
        isRecordObject(difficultyAssessment) &&
        typeof difficultyAssessment.status === "string" &&
        isRecordObject(difficultyAnalysis) &&
        typeof difficultyAnalysis.status === "string"
        ? {
            difficultyAssessment:
              difficultyAssessment as IceFloorMazeDifficultyAssessment,
            difficultyAnalysis:
              difficultyAnalysis as IceFloorMazeDifficultyAnalysis,
          }
        : undefined;
    },
  };

export function createIceFloorMazeDiagnosticSnapshot(input: {
  difficulty: IceFloorMazeDifficulty;
  problemIdentity: IceFloorMazeProblemIdentity;
  buildRevision: string | null;
}): IceFloorMazeDiagnosticSnapshot {
  const { problem } = restoreIceFloorMazeProblem(input.problemIdentity);
  const difficultyAnalysis = analyzeIceFloorMazeDifficulty(problem);
  return {
    ...createInternalDiagnosticSnapshot(iceFloorMazeDiagnosticFormat, input),
    difficultyAssessment: assessIceFloorMazeDifficulty(difficultyAnalysis),
    difficultyAnalysis,
  };
}

function parseIceFloorMazeDiagnosticSnapshot(
  serialized: string,
): IceFloorMazeDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    iceFloorMazeDiagnosticFormat,
  );
}

function restoreIceFloorMazeProblemFromDiagnosticSnapshot(
  snapshot: IceFloorMazeDiagnosticSnapshot,
): IceFloorMazeIdentifiedProblem {
  return restoreIceFloorMazeProblem(snapshot.problemIdentity);
}

export const _private = {
  parseIceFloorMazeDiagnosticSnapshot,
  restoreIceFloorMazeProblemFromDiagnosticSnapshot,
};
