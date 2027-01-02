import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import {
  isCurrentPegSolitaireProblemIdentity,
  type PegSolitaireProblemIdentity,
} from "@/games/peg-solitaire/problem/problem";
import type { PegSolitairePooledProblem } from "@/games/peg-solitaire/problem/problem-pool";
import { restorePegSolitaireProblem } from "@/games/peg-solitaire/problem-selection";

export type PegSolitaireDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "peg-solitaire",
  PegSolitaireDifficulty,
  PegSolitaireProblemIdentity
>;

const pegSolitaireDiagnosticFormat: InternalDiagnosticFormat<PegSolitaireDiagnosticSnapshot> =
  {
    game: "peg-solitaire",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentPegSolitaireProblemIdentity,
  };

export function createPegSolitaireDiagnosticSnapshot(input: {
  difficulty: PegSolitaireDifficulty;
  problemIdentity: PegSolitaireProblemIdentity;
  buildRevision: string | null;
}): PegSolitaireDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(pegSolitaireDiagnosticFormat, input);
}

function parsePegSolitaireDiagnosticSnapshot(
  serialized: string,
): PegSolitaireDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    pegSolitaireDiagnosticFormat,
  );
}

function restorePegSolitaireProblemFromDiagnosticSnapshot(
  snapshot: PegSolitaireDiagnosticSnapshot,
): PegSolitairePooledProblem | null {
  return restorePegSolitaireProblem(snapshot.problemIdentity);
}

export const _private = {
  parsePegSolitaireDiagnosticSnapshot,
  restorePegSolitaireProblemFromDiagnosticSnapshot,
};
