import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeState } from "@/games/ice-floor-maze/puzzle/state";
import { exploreIceFloorMazeStates } from "@/games/ice-floor-maze/puzzle/state-graph";

export type IceFloorMazeDeadlock = {
  reachableStateCount: number;
};

export function findIceFloorMazeDeadlock(
  board: IceFloorMazeBoard,
  state: IceFloorMazeState,
  goal: number,
): IceFloorMazeDeadlock | null {
  const graph = exploreIceFloorMazeStates(board, state, { goal });
  if (!graph) {
    throw new RangeError("Ice floor maze state graph exceeds the limit");
  }
  if (graph.states.some(({ position }) => position === goal)) {
    return null;
  }
  return { reachableStateCount: graph.states.length };
}
