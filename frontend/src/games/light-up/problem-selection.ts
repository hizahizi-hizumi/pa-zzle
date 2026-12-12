import type { LightUpDifficulty } from "@/games/light-up/difficulty";
import {
  isCurrentLightUpProblemIdentity,
  type LightUpRecordedProblemIdentity,
} from "@/games/light-up/problem/problem";
import {
  findLightUpPoolEntry,
  findLightUpPoolEntryByProblemId,
  type LightUpPooledProblem,
  listLightUpPoolEntries,
  toLightUpPooledProblem,
} from "@/games/light-up/problem/problem-pool";
import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";

/** 問題集の問題はレベルを決めてあるので、プレイ時には解探索をしない。 */
export function selectLightUpProblemForDifficulty(
  difficulty: LightUpDifficulty,
  seed: ProblemSeed,
): LightUpPooledProblem {
  const entry = selectProblemPoolEntry(
    listLightUpPoolEntries(difficulty),
    seed,
    `level ${difficulty} Light Up`,
  );
  return toLightUpPooledProblem(entry);
}

/** 問題集に無い identity（生成器の版が今と違う記録など）は復元できないので `null` を返す。 */
export function restoreLightUpProblem(
  identity: LightUpRecordedProblemIdentity,
): LightUpPooledProblem | null {
  const entry = isCurrentLightUpProblemIdentity(identity)
    ? findLightUpPoolEntry(identity)
    : null;
  return entry ? toLightUpPooledProblem(entry) : null;
}

export function selectLightUpProblemById(
  difficulty: LightUpDifficulty,
  problemId: string,
): LightUpPooledProblem | null {
  const entry = findLightUpPoolEntryByProblemId(difficulty, problemId);
  return entry ? toLightUpPooledProblem(entry) : null;
}

export function canSelectLightUpProblemById(
  difficulty: LightUpDifficulty,
  problemId: string,
): boolean {
  return findLightUpPoolEntryByProblemId(difficulty, problemId) !== null;
}
