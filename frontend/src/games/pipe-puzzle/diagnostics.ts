import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { PipePuzzleDifficulty } from "@/games/pipe-puzzle/difficulty";
import {
  isCurrentPipePuzzleProblemIdentity,
  type PipePuzzleProblemIdentity,
} from "@/games/pipe-puzzle/problem/problem";
import type { PipePuzzlePooledProblem } from "@/games/pipe-puzzle/problem/problem-pool";
import { restorePipePuzzleProblem } from "@/games/pipe-puzzle/problem-selection";

export type PipePuzzleDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "pipe-puzzle",
  PipePuzzleDifficulty,
  PipePuzzleProblemIdentity
>;

const pipePuzzleDiagnosticFormat: InternalDiagnosticFormat<PipePuzzleDiagnosticSnapshot> =
  {
    game: "pipe-puzzle",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentPipePuzzleProblemIdentity,
  };

export function createPipePuzzleDiagnosticSnapshot(input: {
  difficulty: PipePuzzleDifficulty;
  problemIdentity: PipePuzzleProblemIdentity;
  buildRevision: string | null;
}): PipePuzzleDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(pipePuzzleDiagnosticFormat, input);
}

function parsePipePuzzleDiagnosticSnapshot(
  serialized: string,
): PipePuzzleDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    pipePuzzleDiagnosticFormat,
  );
}

function restorePipePuzzleProblemFromDiagnosticSnapshot(
  snapshot: PipePuzzleDiagnosticSnapshot,
): PipePuzzlePooledProblem | null {
  return restorePipePuzzleProblem(snapshot.problemIdentity);
}

export const _private = {
  parsePipePuzzleDiagnosticSnapshot,
  restorePipePuzzleProblemFromDiagnosticSnapshot,
};
