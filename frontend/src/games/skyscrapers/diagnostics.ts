import {
  createInternalDiagnosticSnapshot,
  type InternalDiagnosticFormat,
  type InternalDiagnosticSnapshot,
  parseInternalDiagnosticSnapshot,
} from "@/games/diagnostics";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import {
  isCurrentSkyscrapersProblemIdentity,
  type SkyscrapersIdentifiedProblem,
  type SkyscrapersProblemIdentity,
} from "@/games/skyscrapers/problem/problem";
import { restoreSkyscrapersProblem } from "@/games/skyscrapers/problem-selection";

export type SkyscrapersDiagnosticSnapshot = InternalDiagnosticSnapshot<
  "skyscrapers",
  SkyscrapersDifficulty,
  SkyscrapersProblemIdentity
>;

const skyscrapersDiagnosticFormat: InternalDiagnosticFormat<SkyscrapersDiagnosticSnapshot> =
  {
    game: "skyscrapers",
    parseDifficulty: parseDifficultyLevel,
    isProblemIdentity: isCurrentSkyscrapersProblemIdentity,
  };

export function createSkyscrapersDiagnosticSnapshot(input: {
  difficulty: SkyscrapersDifficulty;
  problemIdentity: SkyscrapersProblemIdentity;
  buildRevision: string | null;
}): SkyscrapersDiagnosticSnapshot {
  return createInternalDiagnosticSnapshot(skyscrapersDiagnosticFormat, input);
}

function parseSkyscrapersDiagnosticSnapshot(
  serialized: string,
): SkyscrapersDiagnosticSnapshot {
  return parseInternalDiagnosticSnapshot(
    serialized,
    skyscrapersDiagnosticFormat,
  );
}

function restoreSkyscrapersProblemFromDiagnosticSnapshot(
  snapshot: SkyscrapersDiagnosticSnapshot,
): SkyscrapersIdentifiedProblem | null {
  return restoreSkyscrapersProblem(snapshot.problemIdentity);
}

export const _private = {
  parseSkyscrapersDiagnosticSnapshot,
  restoreSkyscrapersProblemFromDiagnosticSnapshot,
};
