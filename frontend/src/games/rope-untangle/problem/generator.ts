import {
  createProblemSeededRandom,
  type ProblemSeed,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";
import type { RopeUntangleDifficulty } from "@/games/rope-untangle/difficulty";
import { normalizeRopeOrder } from "@/games/rope-untangle/problem/generation/rope-state-space";
import type {
  RopeUntangleGenerationConditions,
  RopeUntangleProblem,
} from "@/games/rope-untangle/problem/problem";

/** 問題集の候補の seed。作る条件は、番号の順に `listRopeUntangleGenerationConditions` を巡回する。 */
export function createRopeUntangleCandidateSeed(
  difficulty: RopeUntangleDifficulty,
  candidateIndex: number,
): ProblemSeed {
  return `rope-untangle:v1:${difficulty}:${candidateIndex}`;
}

/** でたらめに置いた盤。解けるかも、重なりがあるかも確かめていない。 */
export function generateRopeUntangleCandidate(
  seed: ProblemSeed,
  { holeCount, ropeCount, pinnedEndCount }: RopeUntangleGenerationConditions,
): RopeUntangleProblem {
  const random = createProblemSeededRandom(seed);
  const ends = shuffleProblemValues(
    Array.from({ length: holeCount }, (_, hole) => hole),
    random,
  );
  const initialRopes = normalizeRopeOrder(
    holeCount,
    Array.from(
      { length: ropeCount },
      (_, rope) => [ends[rope * 2]!, ends[rope * 2 + 1]!] as const,
    ),
  ).map((holes, id) => ({ id, holes }));
  const pinnedHoles =
    pinnedEndCount === 0
      ? []
      : shuffleProblemValues(initialRopes, random)
          .slice(0, pinnedEndCount)
          .map(({ holes }) => pickProblemValue(holes, random));
  return {
    board: {
      holeCount,
      pinnedHoles: pinnedHoles.toSorted((first, second) => first - second),
    },
    initialRopes,
  };
}
