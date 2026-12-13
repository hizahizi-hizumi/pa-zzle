import type { ProblemSeed } from "@/games/problem-seed";
import { selectProblemPoolEntry } from "@/games/problem-selection";
import type { TsumeShogiDifficulty } from "@/games/tsume-shogi/difficulty";
import type { TsumeShogiProblemIdentity } from "@/games/tsume-shogi/problem/problem";
import {
  findTsumeShogiPooledProblem,
  findTsumeShogiPooledProblemByProblemId,
  hasTsumeShogiPoolProblemId,
  listTsumeShogiPoolEntries,
  type TsumeShogiPooledProblem,
  toTsumeShogiPooledProblem,
} from "@/games/tsume-shogi/problem/problem-pool";

export function selectTsumeShogiProblemForDifficulty(
  difficulty: TsumeShogiDifficulty,
  seed: ProblemSeed,
): TsumeShogiPooledProblem {
  const entryIndex = selectProblemPoolEntry(
    [...listTsumeShogiPoolEntries(difficulty).keys()],
    seed,
    `level ${difficulty} Tsume Shogi`,
  );
  return toTsumeShogiPooledProblem(difficulty, entryIndex);
}

export function restoreTsumeShogiProblem(
  identity: TsumeShogiProblemIdentity,
): TsumeShogiPooledProblem | null {
  return findTsumeShogiPooledProblem(identity);
}

export function selectTsumeShogiProblemById(
  difficulty: TsumeShogiDifficulty,
  problemId: string,
): TsumeShogiPooledProblem | null {
  return findTsumeShogiPooledProblemByProblemId(difficulty, problemId);
}

export function canSelectTsumeShogiProblemById(
  difficulty: TsumeShogiDifficulty,
  problemId: string,
): boolean {
  return hasTsumeShogiPoolProblemId(difficulty, problemId);
}
