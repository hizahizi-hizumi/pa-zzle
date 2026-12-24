import {
  createInitialReadingPosition,
  findNarrowestCell,
  isFilledPosition,
  leavesUnfillableGap,
  listCandidatesOnCell,
  type PackingPuzzleReadingBoard,
  type PackingPuzzleReadingPosition,
  placeOnPosition,
} from "@/games/packing-puzzle/problem/generation/reading-board";

/** 答えの数を数える探索の打ち切り。計算を止めるための値で、人の能力を表さない。 */
const SOLUTION_NODE_LIMIT = 20_000;

const solutionLimit = 2;

type PackingPuzzleSolutionCount = {
  /** 2つ見つけたら数えるのをやめる。 */
  solutionCount: number;
  nodeCount: number;
  exceededNodeLimit: boolean;
};

/** 入る置き方が最も少ないマスから埋めて、答えの数を2つまで数える。調べた局面が `nodeLimit` を超えたら打ち切る。 */
export function countPackingPuzzleSolutions(
  board: PackingPuzzleReadingBoard,
  nodeLimit = SOLUTION_NODE_LIMIT,
): PackingPuzzleSolutionCount {
  let solutionCount = 0;
  let nodeCount = 0;

  /** 数えるのをやめるなら `true`。 */
  function search(position: PackingPuzzleReadingPosition): boolean {
    if (isFilledPosition(position)) {
      solutionCount += 1;
      return solutionCount >= solutionLimit;
    }
    nodeCount += 1;
    if (nodeCount > nodeLimit) {
      return true;
    }
    const cell = findNarrowestCell(board, position);
    if (cell === null) {
      return false;
    }
    for (const placement of listCandidatesOnCell(
      board,
      position.candidates,
      cell,
    )) {
      if (leavesUnfillableGap(board, position, placement)) {
        continue;
      }
      if (search(placeOnPosition(board, position, placement))) {
        return true;
      }
    }
    return false;
  }

  search(createInitialReadingPosition(board));
  return {
    solutionCount,
    nodeCount,
    exceededNodeLimit: nodeCount > nodeLimit,
  };
}
