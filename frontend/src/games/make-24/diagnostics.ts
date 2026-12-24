import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { Make24Difficulty } from "@/games/make-24/difficulty";
import {
  isCurrentMake24ProblemIdentity,
  type Make24IdentifiedProblem,
  type Make24ProblemIdentity,
} from "@/games/make-24/problem/problem";
import { restoreMake24Problem } from "@/games/make-24/problem-selection";

export type Make24DiagnosticSnapshot = InternalDiagnosticSnapshot<
  "make-24",
  Make24Difficulty,
  Make24ProblemIdentity
>;

const make24DiagnosticFormat: InternalDiagnosticFormat<Make24DiagnosticSnapshot> =
  {
    game: "make-24",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentMake24ProblemIdentity,
  };

export function createMake24DiagnosticSnapshot(input: {
  difficulty: Make24Difficulty;
  problemIdentity: Make24ProblemIdentity;
  buildRevision: string | null;
}): Make24DiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(make24DiagnosticFormat, input);
}

function parseMake24DiagnosticSnapshot(
  serialized: string,
): Make24DiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, make24DiagnosticFormat);
}

function restoreMake24ProblemFromDiagnosticSnapshot(
  snapshot: Make24DiagnosticSnapshot,
): Make24IdentifiedProblem | null {
  return restoreMake24Problem(snapshot.problemIdentity);
}

export const _private = {
  parseMake24DiagnosticSnapshot,
  restoreMake24ProblemFromDiagnosticSnapshot,
};
