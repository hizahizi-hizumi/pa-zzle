import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { NurikabeDifficulty } from "@/games/nurikabe/difficulty";
import {
  isCurrentNurikabeProblemIdentity,
  type NurikabeIdentifiedProblem,
  type NurikabeProblemIdentity,
} from "@/games/nurikabe/problem/problem";
import { restoreNurikabeProblem } from "@/games/nurikabe/problem-selection";

export type NurikabeDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "nurikabe",
  NurikabeDifficulty,
  NurikabeProblemIdentity
>;

const nurikabeDiagnosticFormat: InternalDiagnosticFormat<NurikabeDiagnosticSnapshot> =
  {
    game: "nurikabe",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentNurikabeProblemIdentity,
  };

export function createNurikabeDiagnosticSnapshot(input: {
  difficulty: NurikabeDifficulty;
  problemIdentity: NurikabeProblemIdentity;
  buildRevision: string | null;
}): NurikabeDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(nurikabeDiagnosticFormat, input);
}

function parseNurikabeDiagnosticSnapshot(
  serialized: string,
): NurikabeDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, nurikabeDiagnosticFormat);
}

function restoreNurikabeProblemFromDiagnosticSnapshot(
  snapshot: NurikabeDiagnosticSnapshot,
): NurikabeIdentifiedProblem | null {
  return restoreNurikabeProblem(snapshot.problemIdentity);
}

export const _private = {
  parseNurikabeDiagnosticSnapshot,
  restoreNurikabeProblemFromDiagnosticSnapshot,
};
