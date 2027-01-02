import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import {
  isCurrentMatchstickProblemIdentity,
  type MatchstickProblemIdentity,
} from "@/games/matchstick/problem/problem";
import type { MatchstickPooledProblem } from "@/games/matchstick/problem/problem-pool";
import { restoreMatchstickProblem } from "@/games/matchstick/problem-selection";

export type MatchstickDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "matchstick",
  MatchstickDifficulty,
  MatchstickProblemIdentity
>;

const matchstickDiagnosticFormat: InternalDiagnosticFormat<MatchstickDiagnosticSnapshot> =
  {
    game: "matchstick",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentMatchstickProblemIdentity,
  };

export function createMatchstickDiagnosticSnapshot(input: {
  difficulty: MatchstickDifficulty;
  problemIdentity: MatchstickProblemIdentity;
  buildRevision: string | null;
}): MatchstickDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(matchstickDiagnosticFormat, input);
}

function parseMatchstickDiagnosticSnapshot(
  serialized: string,
): MatchstickDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    matchstickDiagnosticFormat,
  );
}

function restoreMatchstickProblemFromDiagnosticSnapshot(
  snapshot: MatchstickDiagnosticSnapshot,
): MatchstickPooledProblem | null {
  return restoreMatchstickProblem(snapshot.problemIdentity);
}

export const _private = {
  parseMatchstickDiagnosticSnapshot,
  restoreMatchstickProblemFromDiagnosticSnapshot,
};
