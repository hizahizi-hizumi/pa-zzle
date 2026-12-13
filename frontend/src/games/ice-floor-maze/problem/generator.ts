import {
  analyzeIceFloorMazeDifficulty,
  type IceFloorMazeDifficultyAnalysis,
} from "@/games/ice-floor-maze/problem/difficulty-analysis";
import type { ElementRecipe } from "@/games/ice-floor-maze/problem/generation/element-objective";
import {
  type ElementSearchSettings,
  searchElementProblem,
} from "@/games/ice-floor-maze/problem/generation/element-search";
import {
  type GenerationProblem,
  markOutsideCells,
} from "@/games/ice-floor-maze/problem/generation/outside-cells";
import {
  CELL_FLOOR,
  CELL_ICE,
  CELL_ROCK,
  fromGenerationBoard,
} from "@/games/ice-floor-maze/problem/generation/state-space";
import { getIceFloorMazeSymmetryKey } from "@/games/ice-floor-maze/problem/generation/symmetry";
import {
  searchTacticProblem,
  type TacticRecipe,
} from "@/games/ice-floor-maze/problem/generation/tactic-search";
import {
  assertIceFloorMazeProblem,
  createIceFloorMazeProblemIdentity,
  type IceFloorMazeIdentifiedProblem,
  type IceFloorMazeProblem,
} from "@/games/ice-floor-maze/problem/problem";
import {
  createProblemSeededRandom,
  type ProblemSeed,
} from "@/games/problem-seed";

/**
 * 1問の生成条件。
 * - `tactics`: 氷と岩（と床）だけの盤面で、手筋の点を最大にする山登り（研究用の生成 v2。床は PoC §10 の近傍を足した）。
 * - `elements`: 要素（もろい岩・薄い氷・雪・滑る氷の塊）を置き、難しさの点を最大にする山登り（研究用の生成 v4・v5）。`search` は山登りの止め方。
 */
export type IceFloorMazeGenerationRecipe =
  | { kind: "tactics"; recipe: TacticRecipe }
  | {
      kind: "elements";
      recipe: ElementRecipe;
      search: ElementSearchSettings;
    };

export type IceFloorMazeGeneratedProblem = IceFloorMazeIdentifiedProblem & {
  optimalMoveCount: number;
  symmetryKey: string;
  analysis: IceFloorMazeDifficultyAnalysis;
  searchIterationCount: number;
  acceptedAtIteration: number | null;
};

type SearchOutcome = {
  problem: GenerationProblem;
  iterationCount: number;
  acceptedAtIteration: number | null;
};

function search(
  generation: IceFloorMazeGenerationRecipe,
  seed: ProblemSeed,
): SearchOutcome | null {
  const random = createProblemSeededRandom(`ice-floor-maze:${seed}`);
  if (generation.kind === "tactics") {
    const { recipe } = generation;
    const found = searchTacticProblem(recipe, random);
    return found
      ? {
          problem: {
            board: {
              width: recipe.width,
              height: recipe.height,
              cells: found.stopper.map((value, cell) =>
                value === 1
                  ? CELL_ROCK
                  : found.floor[cell] === 1
                    ? CELL_FLOOR
                    : CELL_ICE,
              ),
            },
            start: found.start,
            goal: found.goal,
          },
          iterationCount: recipe.iterations,
          acceptedAtIteration: null,
        }
      : null;
  }
  const found = searchElementProblem(
    generation.recipe,
    random,
    generation.search,
  );
  return found && found.goal >= 0
    ? {
        problem: { board: found.board, start: found.start, goal: found.goal },
        iterationCount: found.iterationCount,
        acceptedAtIteration: found.acceptedAtIteration,
      }
    : null;
}

function toPlayableProblem(
  problem: GenerationProblem,
): IceFloorMazeProblem | null {
  const playable = {
    board: fromGenerationBoard(problem.board),
    start: problem.start,
    goal: problem.goal,
  };
  try {
    assertIceFloorMazeProblem(playable);
  } catch {
    return null;
  }
  return playable;
}

export function generateIceFloorMazeProblem(
  generation: IceFloorMazeGenerationRecipe,
  seed: ProblemSeed,
): IceFloorMazeGeneratedProblem | null {
  const outcome = search(generation, seed);
  if (!outcome) {
    return null;
  }
  const problem = toPlayableProblem(markOutsideCells(outcome.problem));
  if (!problem) {
    return null;
  }
  const analysis = analyzeIceFloorMazeDifficulty(problem);
  if (analysis.status !== "analyzed") {
    return null;
  }
  return {
    problem,
    identity: createIceFloorMazeProblemIdentity(problem),
    optimalMoveCount: analysis.features.optimalMoveCount,
    symmetryKey: getIceFloorMazeSymmetryKey(problem),
    analysis,
    searchIterationCount: outcome.iterationCount,
    acceptedAtIteration: outcome.acceptedAtIteration,
  };
}
