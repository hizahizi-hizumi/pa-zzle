import {
  type CandidateRejection,
  createCandidate,
} from "@/games/pearl-loop/problem/generation/candidate";
import { findCandidateConditions } from "@/games/pearl-loop/problem/generation/candidate-stream";
import type {
  GenerationRandom,
  LoopInterior,
} from "@/games/pearl-loop/problem/generation/loop-shape";
import {
  PEARL_LOOP_GENERATOR_VERSION,
  type PearlLoopIdentifiedProblem,
  type PearlLoopProblemIdentity,
} from "@/games/pearl-loop/problem/problem";
import { createProblemSeededRandom } from "@/games/problem-seed";

export type PearlLoopGenerationResult =
  | (PearlLoopIdentifiedProblem & {
      status: "generated";
      /** 答えの輪の内側の面。似た輪の問題を見分けるのに使う。 */
      interior: LoopInterior;
    })
  | { status: "rejected"; reason: CandidateRejection };

function createGenerationRandom(seed: string): GenerationRandom {
  const next = createProblemSeededRandom(`pearl-loop:${seed}`);
  return { next, pickIndex: (count) => Math.floor(next() * count) };
}

/** 盤面の広さのほかの生成条件は、候補番号から決まる。難易度は指定できず、できた問題を分類して振り分ける。 */
export function createPearlLoopProblemIdentity(
  candidateNumber: number,
): PearlLoopProblemIdentity {
  const conditions = findCandidateConditions(candidateNumber);
  if (conditions === null) {
    throw new RangeError(
      `Unknown pearl loop candidate number: ${candidateNumber}`,
    );
  }
  return {
    generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
    seed: String(candidateNumber),
    conditions: { ...conditions.grid },
  };
}

export function generatePearlLoopProblem(
  identity: PearlLoopProblemIdentity,
): PearlLoopGenerationResult {
  if (identity.generatorVersion !== PEARL_LOOP_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported pearl loop generator version: ${identity.generatorVersion}`,
    );
  }
  const conditions = findCandidateConditions(Number(identity.seed));
  if (
    conditions === null ||
    conditions.grid.columns !== identity.conditions.columns ||
    conditions.grid.rows !== identity.conditions.rows
  ) {
    throw new RangeError("Pearl loop conditions do not match the seed");
  }
  const candidate = createCandidate(
    conditions,
    createGenerationRandom(identity.seed),
  );
  return candidate.status === "rejected"
    ? candidate
    : {
        status: "generated",
        problem: { board: candidate.board },
        identity,
        interior: candidate.interior,
      };
}
