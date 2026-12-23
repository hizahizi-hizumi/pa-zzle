import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { LineConnectDifficulty } from "@/games/line-connect/difficulty";
import {
  isCurrentLineConnectProblemIdentity,
  type LineConnectIdentifiedProblem,
  type LineConnectProblemIdentity,
} from "@/games/line-connect/problem/problem";
import { restoreLineConnectProblem } from "@/games/line-connect/problem-selection";

export type LineConnectDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "line-connect",
  LineConnectDifficulty,
  LineConnectProblemIdentity
>;

const lineConnectDiagnosticFormat: InternalDiagnosticFormat<LineConnectDiagnosticSnapshot> =
  {
    game: "line-connect",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentLineConnectProblemIdentity,
  };

export function createLineConnectDiagnosticSnapshot(input: {
  difficulty: LineConnectDifficulty;
  problemIdentity: LineConnectProblemIdentity;
  buildRevision: string | null;
}): LineConnectDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(lineConnectDiagnosticFormat, input);
}

function parseLineConnectDiagnosticSnapshot(
  serialized: string,
): LineConnectDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    lineConnectDiagnosticFormat,
  );
}

function restoreLineConnectProblemFromDiagnosticSnapshot(
  snapshot: LineConnectDiagnosticSnapshot,
): LineConnectIdentifiedProblem | null {
  return restoreLineConnectProblem(snapshot.problemIdentity);
}

export const _private = {
  parseLineConnectDiagnosticSnapshot,
  restoreLineConnectProblemFromDiagnosticSnapshot,
};
