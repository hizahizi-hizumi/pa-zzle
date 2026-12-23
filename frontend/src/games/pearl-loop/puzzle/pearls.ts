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
 * - `broken`: 引いてある糸の通り方が、真珠の決まりに反した。
 * - `pending`: どちらでもない。
 */
export type PearlLoopPearlState = "pending" | "satisfied" | "broken";

/** `undecided` は、糸が2本そろっていないか、枝分かれしていて、どの糸が残るか決まらないこと。 */
type CellPassage = "straight" | "turn" | "undecided";

const oppositeDirections = {
  up: "down",
  right: "left",
  down: "up",
  left: "right",
} as const satisfies Record<PearlLoopDirection, PearlLoopDirection>;

function getPassage(directions: readonly PearlLoopDirection[]): CellPassage {
  const [first, second, ...others] = directions;
  if (first === undefined || second === undefined || others.length > 0) {
    return "undecided";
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
  return passage === "turn" &&
    neighbors.every((neighbor) => neighbor === "straight")
    ? "satisfied"
    : "pending";
}

function judgeWhitePearl(
  passage: CellPassage,
  neighbors: readonly CellPassage[],
): PearlLoopPearlState {
  if (passage === "undecided") {
    return "pending";
  }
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
 * 真珠に引いてある糸の通り方だけで判定する。
 * ほかの糸・×・盤の端のために、もう決まりどおりに通れないことは、遊ぶ人が読む所なので知らせに入れない。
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
  return directions.length > 2
    ? "broken"
    : judgeByPearl[pearl](
        getPassage(directions),
        listNeighborPassages(board, edgeStates, cell, directions),
      );
}
