import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { NumberSnakeDifficulty } from "@/games/number-snake/difficulty";
import {
  isCurrentNumberSnakeProblemIdentity,
  type NumberSnakeIdentifiedProblem,
  type NumberSnakeProblemIdentity,
} from "@/games/number-snake/problem/problem";
import { restoreNumberSnakeProblem } from "@/games/number-snake/problem-selection";

export type NumberSnakeDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "number-snake",
  NumberSnakeDifficulty,
  NumberSnakeProblemIdentity
>;

const numberSnakeDiagnosticFormat: InternalDiagnosticFormat<NumberSnakeDiagnosticSnapshot> =
  {
    game: "number-snake",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentNumberSnakeProblemIdentity,
  };

export function createNumberSnakeDiagnosticSnapshot(input: {
  difficulty: NumberSnakeDifficulty;
  problemIdentity: NumberSnakeProblemIdentity;
  buildRevision: string | null;
}): NumberSnakeDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(numberSnakeDiagnosticFormat, input);
}

function parseNumberSnakeDiagnosticSnapshot(
  serialized: string,
): NumberSnakeDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    numberSnakeDiagnosticFormat,
  );
}

function restoreNumberSnakeProblemFromDiagnosticSnapshot(
  snapshot: NumberSnakeDiagnosticSnapshot,
): NumberSnakeIdentifiedProblem | null {
  return restoreNumberSnakeProblem(snapshot.problemIdentity);
}

export const _private = {
  parseNumberSnakeDiagnosticSnapshot,
  restoreNumberSnakeProblemFromDiagnosticSnapshot,
};
