import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { PearlLoopDifficulty } from "@/games/pearl-loop/difficulty";
import {
  isCurrentPearlLoopProblemIdentity,
  type PearlLoopIdentifiedProblem,
  type PearlLoopProblemIdentity,
} from "@/games/pearl-loop/problem/problem";
import { restorePearlLoopProblem } from "@/games/pearl-loop/problem-selection";

export type PearlLoopDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "pearl-loop",
  PearlLoopDifficulty,
  PearlLoopProblemIdentity
>;

const pearlLoopDiagnosticFormat: InternalDiagnosticFormat<PearlLoopDiagnosticSnapshot> =
  {
    game: "pearl-loop",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentPearlLoopProblemIdentity,
  };

export function createPearlLoopDiagnosticSnapshot(input: {
  difficulty: PearlLoopDifficulty;
  problemIdentity: PearlLoopProblemIdentity;
  buildRevision: string | null;
}): PearlLoopDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(pearlLoopDiagnosticFormat, input);
}

function parsePearlLoopDiagnosticSnapshot(
  serialized: string,
): PearlLoopDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, pearlLoopDiagnosticFormat);
}

function restorePearlLoopProblemFromDiagnosticSnapshot(
  snapshot: PearlLoopDiagnosticSnapshot,
): PearlLoopIdentifiedProblem | null {
  return restorePearlLoopProblem(snapshot.problemIdentity);
}

export const _private = {
  parsePearlLoopDiagnosticSnapshot,
  restorePearlLoopProblemFromDiagnosticSnapshot,
};
