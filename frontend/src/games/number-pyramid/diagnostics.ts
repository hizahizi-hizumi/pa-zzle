import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { NumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import {
  isCurrentNumberPyramidProblemIdentity,
  type NumberPyramidProblemIdentity,
} from "@/games/number-pyramid/problem/problem";
import type { NumberPyramidPooledProblem } from "@/games/number-pyramid/problem/problem-pool";
import { restoreNumberPyramidProblem } from "@/games/number-pyramid/problem-selection";

export type NumberPyramidDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "number-pyramid",
  NumberPyramidDifficulty,
  NumberPyramidProblemIdentity
>;

const numberPyramidDiagnosticFormat: InternalDiagnosticFormat<NumberPyramidDiagnosticSnapshot> =
  {
    game: "number-pyramid",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentNumberPyramidProblemIdentity,
  };

export function createNumberPyramidDiagnosticSnapshot(input: {
  difficulty: NumberPyramidDifficulty;
  problemIdentity: NumberPyramidProblemIdentity;
  buildRevision: string | null;
}): NumberPyramidDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(numberPyramidDiagnosticFormat, input);
}

function parseNumberPyramidDiagnosticSnapshot(
  serialized: string,
): NumberPyramidDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    numberPyramidDiagnosticFormat,
  );
}

function restoreNumberPyramidProblemFromDiagnosticSnapshot(
  snapshot: NumberPyramidDiagnosticSnapshot,
): NumberPyramidPooledProblem | null {
  return restoreNumberPyramidProblem(snapshot.problemIdentity);
}

export const _private = {
  parseNumberPyramidDiagnosticSnapshot,
  restoreNumberPyramidProblemFromDiagnosticSnapshot,
};
