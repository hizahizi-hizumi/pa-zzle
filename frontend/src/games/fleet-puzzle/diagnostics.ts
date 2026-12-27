import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { FleetPuzzleDifficulty } from "@/games/fleet-puzzle/difficulty";
import {
  type FleetPuzzleIdentifiedProblem,
  type FleetPuzzleProblemIdentity,
  isCurrentFleetPuzzleProblemIdentity,
} from "@/games/fleet-puzzle/problem/problem";
import { restoreFleetPuzzleProblem } from "@/games/fleet-puzzle/problem-selection";

export type FleetPuzzleDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "fleet-puzzle",
  FleetPuzzleDifficulty,
  FleetPuzzleProblemIdentity
>;

const fleetPuzzleDiagnosticFormat: InternalDiagnosticFormat<FleetPuzzleDiagnosticSnapshot> =
  {
    game: "fleet-puzzle",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentFleetPuzzleProblemIdentity,
  };

export function createFleetPuzzleDiagnosticSnapshot(input: {
  difficulty: FleetPuzzleDifficulty;
  problemIdentity: FleetPuzzleProblemIdentity;
  buildRevision: string | null;
}): FleetPuzzleDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(fleetPuzzleDiagnosticFormat, input);
}

function parseFleetPuzzleDiagnosticSnapshot(
  serialized: string,
): FleetPuzzleDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    fleetPuzzleDiagnosticFormat,
  );
}

function restoreFleetPuzzleProblemFromDiagnosticSnapshot(
  snapshot: FleetPuzzleDiagnosticSnapshot,
): FleetPuzzleIdentifiedProblem | null {
  return restoreFleetPuzzleProblem(snapshot.problemIdentity);
}

export const _private = {
  parseFleetPuzzleDiagnosticSnapshot,
  restoreFleetPuzzleProblemFromDiagnosticSnapshot,
};
