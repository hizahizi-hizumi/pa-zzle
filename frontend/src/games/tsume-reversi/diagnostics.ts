import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import {
  isCurrentTsumeReversiProblemIdentity,
  type TsumeReversiProblemIdentity,
} from "@/games/tsume-reversi/problem/problem";
import type { TsumeReversiPooledProblem } from "@/games/tsume-reversi/problem/problem-pool";
import { restoreTsumeReversiProblem } from "@/games/tsume-reversi/problem-selection";

export type TsumeReversiDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "tsume-reversi",
  TsumeReversiDifficulty,
  TsumeReversiProblemIdentity
>;

const tsumeReversiDiagnosticFormat: InternalDiagnosticFormat<TsumeReversiDiagnosticSnapshot> =
  {
    game: "tsume-reversi",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentTsumeReversiProblemIdentity,
  };

export function createTsumeReversiDiagnosticSnapshot(input: {
  difficulty: TsumeReversiDifficulty;
  problemIdentity: TsumeReversiProblemIdentity;
  buildRevision: string | null;
}): TsumeReversiDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(tsumeReversiDiagnosticFormat, input);
}

function parseTsumeReversiDiagnosticSnapshot(
  serialized: string,
): TsumeReversiDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    tsumeReversiDiagnosticFormat,
  );
}

function restoreTsumeReversiProblemFromDiagnosticSnapshot(
  snapshot: TsumeReversiDiagnosticSnapshot,
): TsumeReversiPooledProblem | null {
  return restoreTsumeReversiProblem(snapshot.problemIdentity);
}

export const _private = {
  parseTsumeReversiDiagnosticSnapshot,
  restoreTsumeReversiProblemFromDiagnosticSnapshot,
};
