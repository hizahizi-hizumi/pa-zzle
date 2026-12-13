import { spreadBridgesIslands } from "@/games/bridges/problem/generation/island-spread";
import { refineBridgesLayout } from "@/games/bridges/problem/generation/refinement";
import { getBridgesSymmetryKey } from "@/games/bridges/problem/generation/symmetry";
import {
  BRIDGES_GENERATOR_VERSION,
  type BridgesIdentifiedProblem,
  type BridgesProblemIdentity,
  isBridgesGenerationConditions,
} from "@/games/bridges/problem/problem";
import { createProblemSeededRandom } from "@/games/problem-seed";

export type BridgesGeneratedProblem = BridgesIdentifiedProblem & {
  solution: readonly number[];
  symmetryKey: string;
  generationAttemptCount: number;
};

const MAXIMUM_GENERATION_ATTEMPTS = 2000;

function validateIdentity(identity: BridgesProblemIdentity): void {
  if (identity.generatorVersion !== BRIDGES_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported Bridges generator version: ${identity.generatorVersion}`,
    );
  }
  if (!isBridgesGenerationConditions(identity.conditions)) {
    throw new RangeError(
      `Unsupported Bridges generation conditions: ${JSON.stringify(identity.conditions)}`,
    );
  }
}

export function generateBridgesProblem(
  identity: BridgesProblemIdentity,
): BridgesGeneratedProblem {
  validateIdentity(identity);
  const random = createProblemSeededRandom(`bridges:${identity.seed}`);
  for (let attempt = 1; attempt <= MAXIMUM_GENERATION_ATTEMPTS; attempt += 1) {
    const spread = spreadBridgesIslands(
      {
        ...identity.conditions,
        pointSymmetric: identity.conditions.layoutSymmetry === "point",
      },
      random,
    );
    const { refinementSteps, refinementGoal } = identity.conditions;
    const layout =
      spread === null || refinementSteps === 0
        ? spread
        : refineBridgesLayout(spread, refinementSteps, refinementGoal, random);
    if (layout === null) {
      continue;
    }
    return {
      problem: layout.board,
      identity,
      solution: layout.solution,
      symmetryKey: getBridgesSymmetryKey(layout.board),
      generationAttemptCount: attempt,
    };
  }
  throw new BridgesGenerationExhaustedError(identity.seed);
}

export class BridgesGenerationExhaustedError extends Error {
  constructor(seed: string) {
    super(
      `Could not generate a Bridges problem for seed ${seed} within ${MAXIMUM_GENERATION_ATTEMPTS} attempts`,
    );
    this.name = "BridgesGenerationExhaustedError";
  }
}
