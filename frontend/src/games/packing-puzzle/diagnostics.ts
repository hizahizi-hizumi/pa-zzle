import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { PackingPuzzleDifficulty } from "@/games/packing-puzzle/difficulty";
import {
  isCurrentPackingPuzzleProblemIdentity,
  type PackingPuzzleIdentifiedProblem,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import { restorePackingPuzzleProblem } from "@/games/packing-puzzle/problem-selection";

export type PackingPuzzleDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "packing-puzzle",
  PackingPuzzleDifficulty,
  PackingPuzzleProblemIdentity
>;

const packingPuzzleDiagnosticFormat: InternalDiagnosticFormat<PackingPuzzleDiagnosticSnapshot> =
  {
    game: "packing-puzzle",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentPackingPuzzleProblemIdentity,
  };

export function createPackingPuzzleDiagnosticSnapshot(input: {
  difficulty: PackingPuzzleDifficulty;
  problemIdentity: PackingPuzzleProblemIdentity;
  buildRevision: string | null;
}): PackingPuzzleDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(packingPuzzleDiagnosticFormat, input);
}

function parsePackingPuzzleDiagnosticSnapshot(
  serialized: string,
): PackingPuzzleDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    packingPuzzleDiagnosticFormat,
  );
}

function restorePackingPuzzleProblemFromDiagnosticSnapshot(
  snapshot: PackingPuzzleDiagnosticSnapshot,
): PackingPuzzleIdentifiedProblem | null {
  return restorePackingPuzzleProblem(snapshot.problemIdentity);
}

export const _private = {
  parsePackingPuzzleDiagnosticSnapshot,
  restorePackingPuzzleProblemFromDiagnosticSnapshot,
};
