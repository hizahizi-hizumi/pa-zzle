import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { KotobaAteDifficulty } from "@/games/kotoba-ate/difficulty";
import {
  isCurrentKotobaAteProblemIdentity,
  type KotobaAteProblemIdentity,
} from "@/games/kotoba-ate/problem/problem";
import type { KotobaAtePooledProblem } from "@/games/kotoba-ate/problem/problem-pool";
import { restoreKotobaAteProblem } from "@/games/kotoba-ate/problem-selection";

export type KotobaAteDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "kotoba-ate",
  KotobaAteDifficulty,
  KotobaAteProblemIdentity
>;

const kotobaAteDiagnosticFormat: InternalDiagnosticFormat<KotobaAteDiagnosticSnapshot> =
  {
    game: "kotoba-ate",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentKotobaAteProblemIdentity,
  };

export function createKotobaAteDiagnosticSnapshot(input: {
  difficulty: KotobaAteDifficulty;
  problemIdentity: KotobaAteProblemIdentity;
  buildRevision: string | null;
}): KotobaAteDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(kotobaAteDiagnosticFormat, input);
}

function parseKotobaAteDiagnosticSnapshot(
  serialized: string,
): KotobaAteDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, kotobaAteDiagnosticFormat);
}

function restoreKotobaAteProblemFromDiagnosticSnapshot(
  snapshot: KotobaAteDiagnosticSnapshot,
): KotobaAtePooledProblem | null {
  return restoreKotobaAteProblem(snapshot.problemIdentity);
}

export const _private = {
  parseKotobaAteDiagnosticSnapshot,
  restoreKotobaAteProblemFromDiagnosticSnapshot,
};
