import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { LoopPuzzleDifficulty } from "@/games/loop-puzzle/difficulty";
import {
  isCurrentLoopPuzzleProblemIdentity,
  type LoopPuzzleIdentifiedProblem,
  type LoopPuzzleProblemIdentity,
} from "@/games/loop-puzzle/problem/problem";
import { restoreLoopPuzzleProblem } from "@/games/loop-puzzle/problem-selection";

export type LoopPuzzleDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "loop-puzzle",
  LoopPuzzleDifficulty,
  LoopPuzzleProblemIdentity
>;

const loopPuzzleDiagnosticFormat: InternalDiagnosticFormat<LoopPuzzleDiagnosticSnapshot> =
  {
    game: "loop-puzzle",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentLoopPuzzleProblemIdentity,
  };

export function createLoopPuzzleDiagnosticSnapshot(input: {
  difficulty: LoopPuzzleDifficulty;
  problemIdentity: LoopPuzzleProblemIdentity;
  buildRevision: string | null;
}): LoopPuzzleDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(loopPuzzleDiagnosticFormat, input);
}

function parseLoopPuzzleDiagnosticSnapshot(
  serialized: string,
): LoopPuzzleDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    loopPuzzleDiagnosticFormat,
  );
}

function restoreLoopPuzzleProblemFromDiagnosticSnapshot(
  snapshot: LoopPuzzleDiagnosticSnapshot,
): LoopPuzzleIdentifiedProblem | null {
  return restoreLoopPuzzleProblem(snapshot.problemIdentity);
}

export const _private = {
  parseLoopPuzzleDiagnosticSnapshot,
  restoreLoopPuzzleProblemFromDiagnosticSnapshot,
};
