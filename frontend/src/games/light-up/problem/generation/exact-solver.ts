import {
  createInitialLightUpReading,
  fixLightUpBasicReading,
  isLightUpUndecided,
  type LightUpReadingState,
  normalizeLightUpReading,
} from "@/games/light-up/problem/generation/basic-reading";
import type { LightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";

/**
 * 解の数を `solutionLimit` まで数えた結果。
 * - `nodeCount`: 調べた局面の数。
 * - `exceededNodeLimit`: 局面の数が上限を超えて打ち切ったか。打ち切ったら解の数は数え切れていない。
 */
export type LightUpSolutionCount = {
  solutionCount: number;
  nodeCount: number;
  exceededNodeLimit: boolean;
};

/**
 * 一意性を確かめる探索の局面の数の上限。問題集の盤面は数百局面で決まり、上限は人の能力ではなく計算の打ち切り。
 */
export const LIGHT_UP_EXACT_NODE_LIMIT = 200_000;

/**
 * 完全な解探索。基本の読みで止まるまで進め、照らせる候補が最も少ない照らされていないマスについて、
 * 候補のどれに電球を置くかで分ける（前の候補は置かないと決めて次の候補を試す）。
 */
export function countLightUpSolutions(
  board: LightUpReadingBoard,
  solutionLimit = 2,
  nodeLimit = LIGHT_UP_EXACT_NODE_LIMIT,
): LightUpSolutionCount {
  let nodeCount = 0;
  let solutionCount = 0;
  let exceededNodeLimit = false;

  function search(initial: LightUpReadingState): void {
    nodeCount += 1;
    if (nodeCount > nodeLimit) {
      exceededNodeLimit = true;
      return;
    }
    const fixpoint = fixLightUpBasicReading(board, initial);
    if (!fixpoint) {
      return;
    }
    const { state } = fixpoint;
    let branchCell = -1;
    let branchCandidateCount = Number.POSITIVE_INFINITY;
    let hasUndecided = false;
    for (let cellIndex = 0; cellIndex < board.cellCount; cellIndex += 1) {
      if (isLightUpUndecided(state, cellIndex)) {
        hasUndecided = true;
      }
      if (state.lit[cellIndex] === 1) {
        continue;
      }
      const candidateCount = (board.sights[cellIndex] ?? []).filter((seen) =>
        isLightUpUndecided(state, seen),
      ).length;
      if (candidateCount < branchCandidateCount) {
        branchCandidateCount = candidateCount;
        branchCell = cellIndex;
      }
    }
    if (!hasUndecided) {
      solutionCount += 1;
      return;
    }
    const candidates = (board.sights[branchCell] ?? []).filter((seen) =>
      isLightUpUndecided(state, seen),
    );
    const triedBlocked = state.blocked.slice();
    for (const candidate of candidates) {
      if (solutionCount >= solutionLimit || exceededNodeLimit) {
        return;
      }
      const bulbs = state.bulbs.slice();
      bulbs[candidate] = 1;
      const next = normalizeLightUpReading(board, bulbs, triedBlocked);
      if (next) {
        search(next);
      }
      triedBlocked[candidate] = 1;
    }
  }

  const initial = createInitialLightUpReading(board);
  if (initial) {
    search(initial);
  }
  return { solutionCount, nodeCount, exceededNodeLimit };
}
