import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { ShikakuDifficulty } from "@/games/shikaku/difficulty";
import {
  isCurrentShikakuProblemIdentity,
  type ShikakuIdentifiedProblem,
  type ShikakuProblemIdentity,
} from "@/games/shikaku/problem/problem";
import { restoreShikakuProblem } from "@/games/shikaku/problem-selection";

export type ShikakuDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "shikaku",
  ShikakuDifficulty,
  ShikakuProblemIdentity
>;

const shikakuDiagnosticFormat: InternalDiagnosticFormat<ShikakuDiagnosticSnapshot> =
  {
    game: "shikaku",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentShikakuProblemIdentity,
  };

export function createShikakuDiagnosticSnapshot(input: {
  difficulty: ShikakuDifficulty;
  problemIdentity: ShikakuProblemIdentity;
  buildRevision: string | null;
}): ShikakuDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(shikakuDiagnosticFormat, input);
}

function parseShikakuDiagnosticSnapshot(
  serialized: string,
): ShikakuDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, shikakuDiagnosticFormat);
}

function restoreShikakuProblemFromDiagnosticSnapshot(
  snapshot: ShikakuDiagnosticSnapshot,
): ShikakuIdentifiedProblem | null {
  return restoreShikakuProblem(snapshot.problemIdentity);
}

export const _private = {
  parseShikakuDiagnosticSnapshot,
  restoreShikakuProblemFromDiagnosticSnapshot,
};
