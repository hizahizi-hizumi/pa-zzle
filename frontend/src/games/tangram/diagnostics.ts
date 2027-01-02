import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { TangramDifficulty } from "@/games/tangram/difficulty";
import {
  isCurrentTangramProblemIdentity,
  type TangramProblemIdentity,
} from "@/games/tangram/problem/problem";
import type { TangramPooledProblem } from "@/games/tangram/problem/problem-pool";
import { restoreTangramProblem } from "@/games/tangram/problem-selection";

export type TangramDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "tangram",
  TangramDifficulty,
  TangramProblemIdentity
>;

const tangramDiagnosticFormat: InternalDiagnosticFormat<TangramDiagnosticSnapshot> =
  {
    game: "tangram",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentTangramProblemIdentity,
  };

export function createTangramDiagnosticSnapshot(input: {
  difficulty: TangramDifficulty;
  problemIdentity: TangramProblemIdentity;
  buildRevision: string | null;
}): TangramDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(tangramDiagnosticFormat, input);
}

function parseTangramDiagnosticSnapshot(
  serialized: string,
): TangramDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, tangramDiagnosticFormat);
}

function restoreTangramProblemFromDiagnosticSnapshot(
  snapshot: TangramDiagnosticSnapshot,
): TangramPooledProblem | null {
  return restoreTangramProblem(snapshot.problemIdentity);
}

export const _private = {
  parseTangramDiagnosticSnapshot,
  restoreTangramProblemFromDiagnosticSnapshot,
};
