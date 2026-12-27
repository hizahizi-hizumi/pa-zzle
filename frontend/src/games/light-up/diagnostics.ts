import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import {
  isCurrentLightUpProblemIdentity,
  type LightUpIdentifiedProblem,
  type LightUpProblemIdentity,
} from "@/games/light-up/problem/problem";
import { restoreLightUpProblem } from "@/games/light-up/problem-selection";

export type LightUpDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "light-up",
  LightUpDifficulty,
  LightUpProblemIdentity
>;

const lightUpDiagnosticFormat: InternalDiagnosticFormat<LightUpDiagnosticSnapshot> =
  {
    game: "light-up",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentLightUpProblemIdentity,
  };

export function createLightUpDiagnosticSnapshot(input: {
  difficulty: LightUpDifficulty;
  problemIdentity: LightUpProblemIdentity;
  buildRevision: string | null;
}): LightUpDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(lightUpDiagnosticFormat, input);
}

function parseLightUpDiagnosticSnapshot(
  serialized: string,
): LightUpDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(serialized, lightUpDiagnosticFormat);
}

function restoreLightUpProblemFromDiagnosticSnapshot(
  snapshot: LightUpDiagnosticSnapshot,
): LightUpIdentifiedProblem | null {
  return restoreLightUpProblem(snapshot.problemIdentity);
}

export const _private = {
  parseLightUpDiagnosticSnapshot,
  restoreLightUpProblemFromDiagnosticSnapshot,
};
