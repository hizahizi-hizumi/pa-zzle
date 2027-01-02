import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import {
  isCurrentWadoKaichinProblemIdentity,
  type WadoKaichinIdentifiedProblem,
  type WadoKaichinRecordedProblemIdentity,
} from "@/games/wado-kaichin/problem/problem";
import {
  findWadoKaichinPoolEntry,
  findWadoKaichinPoolEntryByProblemId,
  listWadoKaichinPoolEntries,
  toWadoKaichinPooledProblem,
} from "@/games/wado-kaichin/problem/problem-pool";

export function selectWadoKaichinProblemForDifficulty(
  difficulty: WadoKaichinDifficulty,
  seed: ProblemSeed,
): WadoKaichinIdentifiedProblem {
  const entry = selectProblemPoolEntry(
    listWadoKaichinPoolEntries(difficulty),
    seed,
    `level ${difficulty} Wado Kaichin`,
  );
  return toWadoKaichinPooledProblem(entry);
}

export function restoreWadoKaichinProblem(
  identity: WadoKaichinRecordedProblemIdentity,
): WadoKaichinIdentifiedProblem | null {
  const entry = isCurrentWadoKaichinProblemIdentity(identity)
    ? findWadoKaichinPoolEntry(identity)
    : null;
  return entry ? toWadoKaichinPooledProblem(entry) : null;
}

export function selectWadoKaichinProblemById(
  difficulty: WadoKaichinDifficulty,
  problemId: string,
): WadoKaichinIdentifiedProblem | null {
  const entry = findWadoKaichinPoolEntryByProblemId(difficulty, problemId);
  return entry ? toWadoKaichinPooledProblem(entry) : null;
}

export function canSelectWadoKaichinProblemById(
  difficulty: WadoKaichinDifficulty,
  problemId: string,
): boolean {
  return findWadoKaichinPoolEntryByProblemId(difficulty, problemId) !== null;
}
