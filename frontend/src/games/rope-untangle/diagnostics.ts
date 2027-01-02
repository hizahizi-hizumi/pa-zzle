import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import {
  isCurrentRopeUntangleProblemIdentity,
  type RopeUntangleProblemIdentity,
} from "@/games/rope-untangle/problem/problem";
import type { RopeUntanglePooledProblem } from "@/games/rope-untangle/problem/problem-pool";
import { restoreRopeUntangleProblem } from "@/games/rope-untangle/problem-selection";

export type RopeUntangleDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "rope-untangle",
  RopeUntangleDifficulty,
  RopeUntangleProblemIdentity
>;

const ropeUntangleDiagnosticFormat: InternalDiagnosticFormat<RopeUntangleDiagnosticSnapshot> =
  {
    game: "rope-untangle",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentRopeUntangleProblemIdentity,
  };

export function createRopeUntangleDiagnosticSnapshot(input: {
  difficulty: RopeUntangleDifficulty;
  problemIdentity: RopeUntangleProblemIdentity;
  buildRevision: string | null;
}): RopeUntangleDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(ropeUntangleDiagnosticFormat, input);
}

function parseRopeUntangleDiagnosticSnapshot(
  serialized: string,
): RopeUntangleDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    ropeUntangleDiagnosticFormat,
  );
}

function restoreRopeUntangleProblemFromDiagnosticSnapshot(
  snapshot: RopeUntangleDiagnosticSnapshot,
): RopeUntanglePooledProblem | null {
  return restoreRopeUntangleProblem(snapshot.problemIdentity);
}

export const _private = {
  parseRopeUntangleDiagnosticSnapshot,
  restoreRopeUntangleProblemFromDiagnosticSnapshot,
};
