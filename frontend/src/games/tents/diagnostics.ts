import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { TentsDifficulty } from "@/games/tents/difficulty";
import {
  isCurrentTentsProblemIdentity,
  type TentsIdentifiedProblem,
  type TentsProblemIdentity,
} from "@/games/tents/problem/problem";
import { restoreTentsProblem } from "@/games/tents/problem-selection";

export type TentsDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "tents",
  TentsDifficulty,
  TentsProblemIdentity
>;

const tentsDiagnosticFormat: InternalDiagnosticFormat<TentsDiagnosticSnapshot> =
  {
    game: "tents",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentTentsProblemIdentity,
  };

export function createTentsDiagnosticSnapshot(input: {
  difficulty: TentsDifficulty;
  problemIdentity: TentsProblemIdentity;
  buildRevision: string | null;
}): TentsDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(tentsDiagnosticFormat, input);
}

function parseTentsDiagnosticSnapshot(
  serialized: string,
): TentsDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, tentsDiagnosticFormat);
}

function restoreTentsProblemFromDiagnosticSnapshot(
  snapshot: TentsDiagnosticSnapshot,
): TentsIdentifiedProblem | null {
  return restoreTentsProblem(snapshot.problemIdentity);
}

export const _private = {
  parseTentsDiagnosticSnapshot,
  restoreTentsProblemFromDiagnosticSnapshot,
};
