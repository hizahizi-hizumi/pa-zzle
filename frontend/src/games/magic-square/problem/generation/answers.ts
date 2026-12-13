import {
  countMagicSquareSolutions,
  type MagicSquareGrid,
  type MagicSquareSolverResult,
} from "@/games/magic-square/problem/generation/solver";
import { type ProblemRandom, pickProblemValue } from "@/games/problem-seed";

export const MAGIC_SQUARE_RANDOM_SEARCH_NODE_CAP = 200_000;

let allSquares4Enumeration: MagicSquareSolverResult | null = null;

/** 空の 4×4 の盤面を解法器で数え上げた結果。重いので、1回だけ数え上げて使い回す。 */
function enumerateAllMagicSquares4(): MagicSquareSolverResult {
  if (allSquares4Enumeration === null) {
    allSquares4Enumeration = countMagicSquareSolutions(4, Array(16).fill(0), {
      limit: Number.POSITIVE_INFINITY,
      nodeCap: null,
      collect: true,
    });
  }
  return allSquares4Enumeration;
}

export function listAllMagicSquares4(): readonly MagicSquareGrid[] {
  return enumerateAllMagicSquares4().solutions;
}

export function pickMagicSquare4(random: ProblemRandom): MagicSquareGrid {
  return pickProblemValue(listAllMagicSquares4(), random);
}

export function createRandomMagicSquare(
  size: number,
  random: ProblemRandom,
  nodeCap: number = MAGIC_SQUARE_RANDOM_SEARCH_NODE_CAP,
): { square: MagicSquareGrid; nodes: number } {
  let nodes = 0;
  for (;;) {
    const result = countMagicSquareSolutions(size, Array(size * size).fill(0), {
      limit: 1,
      nodeCap,
      random,
      collect: true,
    });
    nodes += result.nodes;
    const [square] = result.solutions;
    if (square) {
      return { square, nodes };
    }
  }
}

export const _private = { enumerateAllMagicSquares4 };
