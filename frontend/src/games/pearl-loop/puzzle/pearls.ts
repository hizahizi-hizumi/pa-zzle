import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  getPearlLoopNeighborCell,
  type PearlLoopDirection,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";

/**
 * - `satisfied`: 今の糸だけで、真珠の決まりに合うことが確定した。答えと同じ通り方とは限らない。
 * - `broken`: 今の糸を消さない限り、真珠の決まりに合わないことが確定した。
 * - `pending`: どちらも確定していない。
 */
export type PearlLoopPearlState = "pending" | "satisfied" | "broken";

type CellPassage = "straight" | "turn" | "branch" | "unfinished";

const oppositeDirections = {
  up: "down",
  right: "left",
  down: "up",
  left: "right",
} as const satisfies Record<PearlLoopDirection, PearlLoopDirection>;

function getPassage(directions: readonly PearlLoopDirection[]): CellPassage {
  const [first, second] = directions;
  if (first === undefined || second === undefined) {
    return "unfinished";
  }
  if (directions.length > 2) {
    return "branch";
  }
  return oppositeDirections[first] === second ? "straight" : "turn";
}

function listNeighborPassages(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
  directions: readonly PearlLoopDirection[],
): CellPassage[] {
  return directions.flatMap(function getNeighborPassage(direction) {
    const neighbor = getPearlLoopNeighborCell(grid, cell, direction);
    return neighbor === null
      ? []
      : [getPassage(listPearlLoopThreadDirections(grid, edgeStates, neighbor))];
  });
}

function judgeBlackPearl(
  passage: CellPassage,
  neighbors: readonly CellPassage[],
): PearlLoopPearlState {
  if (passage === "straight" || neighbors.includes("turn")) {
    return "broken";
  }
  return neighbors.every((neighbor) => neighbor === "straight")
    ? "satisfied"
    : "pending";
}

function judgeWhitePearl(
  passage: CellPassage,
  neighbors: readonly CellPassage[],
): PearlLoopPearlState {
  if (
    passage === "turn" ||
    neighbors.every((neighbor) => neighbor === "straight")
  ) {
    return "broken";
  }
  return neighbors.includes("turn") ? "satisfied" : "pending";
}

const judgeByPearl = {
  white: judgeWhitePearl,
  black: judgeBlackPearl,
} as const satisfies Record<PearlLoopPearl, typeof judgeWhitePearl>;

/**
 * 引いてある糸だけで判定する。盤の端や×のために通れなくなることは、遊ぶ人が読む所なので知らせに入れない。
 */
export function getPearlLoopPearlState(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
): PearlLoopPearlState | null {
  const pearl = board.pearls[cell] ?? null;
  if (pearl === null) {
    return null;
  }

  const directions = listPearlLoopThreadDirections(board, edgeStates, cell);
  const passage = getPassage(directions);
  if (passage === "unfinished") {
    return "pending";
  }
  if (passage === "branch") {
    return "broken";
  }
  const neighbors = listNeighborPassages(board, edgeStates, cell, directions);
  // となりのマスの枝分かれは、そのマスの違反として知らせる。
  return neighbors.includes("branch")
    ? "pending"
    : judgeByPearl[pearl](passage, neighbors);
}
