import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  getPearlLoopNeighborCell,
  type PearlLoopDirection,
  type PearlLoopGrid,
  pearlLoopDirections,
} from "@/games/pearl-loop/puzzle/grid";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";

/**
 * - `satisfied`: 今の糸だけで、真珠の決まりに合うことが確定した。答えと同じ通り方とは限らない。
 * - `broken`: 糸をどう足しても、真珠の決まりに合わないことが確定した。
 * - `pending`: どちらも確定していないか、まだ糸が真珠に届いていない。
 */
export type PearlLoopPearlState = "pending" | "satisfied" | "broken";

type CellPassage = "straight" | "turn";

const anyPassage: readonly CellPassage[] = ["straight", "turn"];

const oppositeDirections = {
  up: "down",
  right: "left",
  down: "up",
  left: "right",
} as const satisfies Record<PearlLoopDirection, PearlLoopDirection>;

function getPassage(
  one: PearlLoopDirection,
  other: PearlLoopDirection,
): CellPassage {
  return oppositeDirections[one] === other ? "straight" : "turn";
}

/** 真珠から `direction` のとなりのマスを、今の糸に足して通るときに、ありうる通り方。 */
function listNeighborPassages(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
  direction: PearlLoopDirection,
): readonly CellPassage[] {
  const neighbor = getPearlLoopNeighborCell(grid, cell, direction);
  // 盤の端で通れないことは、遊ぶ人が読む所なので、判定に入れない。
  if (neighbor === null) {
    return anyPassage;
  }
  const directions = listPearlLoopThreadDirections(grid, edgeStates, neighbor);
  // 枝分かれは、そのマスの違反として知らせる。どの糸が残るかは決まらないので、どちらの通り方もありうるとみなす。
  if (directions.length > 2) {
    return anyPassage;
  }
  const back = oppositeDirections[direction];
  const [onward, ...others] = directions.filter((toward) => toward !== back);
  if (onward === undefined) {
    return anyPassage;
  }
  return others.length === 0 ? [getPassage(back, onward)] : [];
}

type NeighborPassages = readonly (readonly CellPassage[])[];

const requiredPassage = {
  white: "straight",
  black: "turn",
} as const satisfies Record<PearlLoopPearl, CellPassage>;

function canSatisfy(
  pearl: PearlLoopPearl,
  neighbors: NeighborPassages,
): boolean {
  return pearl === "black"
    ? neighbors.every((passages) => passages.includes("straight"))
    : neighbors.every((passages) => passages.length > 0) &&
        neighbors.some((passages) => passages.includes("turn"));
}

function isCertainlySatisfied(
  pearl: PearlLoopPearl,
  neighbors: NeighborPassages,
): boolean {
  return pearl === "black"
    ? neighbors.every((passages) => !passages.includes("turn"))
    : neighbors.some((passages) => !passages.includes("straight"));
}

/** 今の糸を残したまま真珠を通る、真珠の色に合う2つの向き。 */
function listWaysThrough(
  pearl: PearlLoopPearl,
  directions: readonly PearlLoopDirection[],
): (readonly [PearlLoopDirection, PearlLoopDirection])[] {
  return pearlLoopDirections
    .flatMap((one, index) =>
      pearlLoopDirections
        .slice(index + 1)
        .map((other) => [one, other] as const),
    )
    .filter(
      ([one, other]) =>
        getPassage(one, other) === requiredPassage[pearl] &&
        directions.every((toward) => toward === one || toward === other),
    );
}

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
  if (directions.length === 0) {
    return "pending";
  }
  const satisfiableWays = listWaysThrough(pearl, directions)
    .map((way) =>
      way.map((direction) =>
        listNeighborPassages(board, edgeStates, cell, direction),
      ),
    )
    .filter((neighbors) => canSatisfy(pearl, neighbors));
  if (satisfiableWays.length === 0) {
    return "broken";
  }
  const passed = directions.length === 2;
  return passed &&
    satisfiableWays.every((neighbors) => isCertainlySatisfied(pearl, neighbors))
    ? "satisfied"
    : "pending";
}
