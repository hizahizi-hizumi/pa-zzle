import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import {
  isCurrentWadoKaichinProblemIdentity,
  type WadoKaichinIdentifiedProblem,
  type WadoKaichinProblemIdentity,
} from "@/games/wado-kaichin/problem/problem";
import { restoreWadoKaichinProblem } from "@/games/wado-kaichin/problem-selection";

export type WadoKaichinDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "wado-kaichin",
  WadoKaichinDifficulty,
  WadoKaichinProblemIdentity
>;

const wadoKaichinDiagnosticFormat: InternalDiagnosticFormat<WadoKaichinDiagnosticSnapshot> =
  {
    game: "wado-kaichin",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentWadoKaichinProblemIdentity,
  };

export function createWadoKaichinDiagnosticSnapshot(input: {
  difficulty: WadoKaichinDifficulty;
  problemIdentity: WadoKaichinProblemIdentity;
  buildRevision: string | null;
}): WadoKaichinDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(wadoKaichinDiagnosticFormat, input);
}

function parseWadoKaichinDiagnosticSnapshot(
  serialized: string,
): WadoKaichinDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    wadoKaichinDiagnosticFormat,
  );
}

function restoreWadoKaichinProblemFromDiagnosticSnapshot(
  snapshot: WadoKaichinDiagnosticSnapshot,
): WadoKaichinIdentifiedProblem | null {
  return restoreWadoKaichinProblem(snapshot.problemIdentity);
}

export const _private = {
  parseWadoKaichinDiagnosticSnapshot,
  restoreWadoKaichinProblemFromDiagnosticSnapshot,
};
