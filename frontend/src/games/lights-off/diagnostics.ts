import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import {
  isCurrentLightsOffProblemIdentity,
  type LightsOffProblemIdentity,
} from "@/games/lights-off/problem/problem";
import type { LightsOffPooledProblem } from "@/games/lights-off/problem/problem-pool";
import { restoreLightsOffProblem } from "@/games/lights-off/problem-selection";

export type LightsOffDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "lights-off",
  LightsOffDifficulty,
  LightsOffProblemIdentity
>;

const lightsOffDiagnosticFormat: InternalDiagnosticFormat<LightsOffDiagnosticSnapshot> =
  {
    game: "lights-off",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentLightsOffProblemIdentity,
  };

export function createLightsOffDiagnosticSnapshot(input: {
  difficulty: LightsOffDifficulty;
  problemIdentity: LightsOffProblemIdentity;
  buildRevision: string | null;
}): LightsOffDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(lightsOffDiagnosticFormat, input);
}

function parseLightsOffDiagnosticSnapshot(
  serialized: string,
): LightsOffDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, lightsOffDiagnosticFormat);
}

function restoreLightsOffProblemFromDiagnosticSnapshot(
  snapshot: LightsOffDiagnosticSnapshot,
): LightsOffPooledProblem | null {
  return restoreLightsOffProblem(snapshot.problemIdentity);
}

export const _private = {
  parseLightsOffDiagnosticSnapshot,
  restoreLightsOffProblemFromDiagnosticSnapshot,
};
