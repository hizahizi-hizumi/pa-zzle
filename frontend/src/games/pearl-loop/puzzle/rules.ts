import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopOnlyLoop,
  listPearlLoopBranchingCells,
  listPearlLoopStrands,
  type PearlLoopStrand,
} from "@/games/pearl-loop/puzzle/loop";
import {
  getPearlLoopPearlState,
  type PearlLoopPearlState,
} from "@/games/pearl-loop/puzzle/pearls";

/**
 * 盤面が仕上がる前に閉じた輪。
 * - `missed-pearl`: 輪が通っていない真珠がある。
 * - `leftover-thread`: 輪は全部の真珠を通っているが、輪の外に糸が残っている。
 */
export type PearlLoopPrematureLoop = {
  cells: readonly number[];
  reason: "missed-pearl" | "leftover-thread";
};

export type PearlLoopBoardStatus = {
  /** マスの番号の順。真珠の無いマスは `null`。 */
  pearlStates: readonly (PearlLoopPearlState | null)[];
  branchingCells: readonly number[];
  prematureLoops: readonly PearlLoopPrematureLoop[];
};

function listPearlStates(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
): (PearlLoopPearlState | null)[] {
  return board.pearls.map((_, cell) =>
    getPearlLoopPearlState(board, edgeStates, cell),
  );
}

function passesEveryPearl(
  board: PearlLoopBoard,
  { cells }: PearlLoopStrand,
): boolean {
  return board.pearls.every(
    (pearl, cell) => pearl === null || cells.includes(cell),
  );
}

function listPrematureLoops(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
): PearlLoopPrematureLoop[] {
  const strands = listPearlLoopStrands(board, edgeStates);
  return strands.flatMap(
    function inspectStrand(strand): PearlLoopPrematureLoop[] {
      if (!strand.closed) {
        return [];
      }
      if (!passesEveryPearl(board, strand)) {
        return [{ cells: strand.cells, reason: "missed-pearl" }];
      }
      return strands.length > 1
        ? [{ cells: strand.cells, reason: "leftover-thread" }]
        : [];
    },
  );
}

export function inspectPearlLoopBoard(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
): PearlLoopBoardStatus {
  return {
    pearlStates: listPearlStates(board, edgeStates),
    branchingCells: listPearlLoopBranchingCells(board, edgeStates),
    prematureLoops: listPrematureLoops(board, edgeStates),
  };
}

/** 違反が1つも無く、全部の真珠を通る輪ができているのに、輪の外に糸が残っているときの、その輪のマス。 */
export function findPearlLoopFinishedLoop({
  pearlStates,
  branchingCells,
  prematureLoops,
}: PearlLoopBoardStatus): readonly number[] | null {
  const [loop, ...otherLoops] = prematureLoops;
  return loop?.reason === "leftover-thread" &&
    otherLoops.length === 0 &&
    branchingCells.length === 0 &&
    !pearlStates.includes("broken")
    ? loop.cells
    : null;
}

export function isPearlLoopSolved(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
): boolean {
  return (
    findPearlLoopOnlyLoop(board, edgeStates) !== null &&
    listPearlStates(board, edgeStates).every(
      (state) => state === null || state === "satisfied",
    )
  );
}
