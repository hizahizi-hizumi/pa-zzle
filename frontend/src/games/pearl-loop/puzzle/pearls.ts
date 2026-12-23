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
 * - `broken`: 引いてある糸の通り方が、真珠の決まりに反した。糸を足しただけでは変わらない。
 * - `pending`: どちらでもない。
 */
export type PearlLoopPearlState = "pending" | "satisfied" | "broken";

/**
 * 真珠の決まりに反したわけ。
 * - `branched`: 真珠の所で枝分かれした。
 * - `black-straight`: 黒をまっすぐ通った。
 * - `black-turned-beside`: 黒のすぐ前か次のマスで曲がった。
 * - `white-turned`: 白の所で曲がった。
 * - `white-straight-beside`: 白のすぐ前のマスも次のマスも、まっすぐ通った。
 */
export type PearlLoopPearlBreach =
  | "branched"
  | "black-straight"
  | "black-turned-beside"
  | "white-turned"
  | "white-straight-beside";

/** `undecided` は、糸が2本そろっていないこと。 */
type PearlPassage = "straight" | "turn" | "undecided";

/** 真珠から糸の出たとなりのマスで、その先へ延びる糸。枝分かれしていれば、`goesStraight` と `turns` の両方が真になりうる。 */
type NeighborThreads = {
  goesStraight: boolean;
  turns: boolean;
  branches: boolean;
};

type PearlThreads = {
  passage: PearlPassage;
  neighbors: readonly NeighborThreads[];
};

const oppositeDirections = {
  up: "down",
  right: "left",
  down: "up",
  left: "right",
} as const satisfies Record<PearlLoopDirection, PearlLoopDirection>;

function getPassage([
  first,
  second,
]: readonly PearlLoopDirection[]): PearlPassage {
  if (first === undefined || second === undefined) {
    return "undecided";
  }
  return oppositeDirections[first] === second ? "straight" : "turn";
}

function readNeighborThreads(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
  direction: PearlLoopDirection,
): NeighborThreads[] {
  const neighbor = getPearlLoopNeighborCell(grid, cell, direction);
  if (neighbor === null) {
    return [];
  }
  const onward = listPearlLoopThreadDirections(
    grid,
    edgeStates,
    neighbor,
  ).filter((other) => other !== oppositeDirections[direction]);
  return [
    {
      goesStraight: onward.includes(direction),
      turns: onward.some((other) => other !== direction),
      branches: onward.length > 1,
    },
  ];
}

function findBlackBreach({
  passage,
  neighbors,
}: PearlThreads): PearlLoopPearlBreach | null {
  if (passage === "straight") {
    return "black-straight";
  }
  return neighbors.some(({ turns }) => turns) ? "black-turned-beside" : null;
}

function findWhiteBreach({
  passage,
  neighbors,
}: PearlThreads): PearlLoopPearlBreach | null {
  if (passage === "turn") {
    return "white-turned";
  }
  return passage === "straight" &&
    neighbors.every(({ goesStraight }) => goesStraight)
    ? "white-straight-beside"
    : null;
}

/** 破っていない真珠が、決まりに合ったと確定したか。枝分かれしたとなりのマスは、どの糸が残るか決まらないので数えない。 */
function isSatisfied(
  pearl: PearlLoopPearl,
  { passage, neighbors }: PearlThreads,
): boolean {
  return pearl === "black"
    ? passage === "turn" && neighbors.every(({ goesStraight }) => goesStraight)
    : passage === "straight" &&
        neighbors.some(({ turns, branches }) => turns && !branches);
}

function readPearlThreads(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
  directions: readonly PearlLoopDirection[],
): PearlThreads {
  return {
    passage: getPassage(directions),
    neighbors: directions.flatMap((direction) =>
      readNeighborThreads(grid, edgeStates, cell, direction),
    ),
  };
}

const breachFinders = {
  white: findWhiteBreach,
  black: findBlackBreach,
} as const satisfies Record<PearlLoopPearl, typeof findWhiteBreach>;

type PearlInspection = {
  state: PearlLoopPearlState;
  breach: PearlLoopPearlBreach | null;
};

/**
 * 真珠に引いてある糸の通り方だけで判定する。
 * ほかの糸・×・盤の端のために、もう決まりどおりに通れないことは、遊ぶ人が読む所なので知らせに入れない。
 */
function inspectPearl(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
): PearlInspection | null {
  const pearl = board.pearls[cell] ?? null;
  if (pearl === null) {
    return null;
  }
  const directions = listPearlLoopThreadDirections(board, edgeStates, cell);
  if (directions.length > 2) {
    return { state: "broken", breach: "branched" };
  }
  const threads = readPearlThreads(board, edgeStates, cell, directions);
  const breach = breachFinders[pearl](threads);
  if (breach !== null) {
    return { state: "broken", breach };
  }
  return {
    state: isSatisfied(pearl, threads) ? "satisfied" : "pending",
    breach: null,
  };
}

export function getPearlLoopPearlState(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
): PearlLoopPearlState | null {
  return inspectPearl(board, edgeStates, cell)?.state ?? null;
}

/** 破っていない真珠と、真珠の無いマスでは `null`。 */
export function findPearlLoopPearlBreach(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
): PearlLoopPearlBreach | null {
  return inspectPearl(board, edgeStates, cell)?.breach ?? null;
}
