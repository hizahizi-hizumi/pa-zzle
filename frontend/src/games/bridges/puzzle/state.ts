import {
  type BridgesBoard,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";

export type BridgeCount = 0 | 1 | 2;

export type BridgesPuzzleState = {
  bridges: readonly BridgeCount[];
};

export function createInitialBridgesState(
  board: BridgesBoard,
): BridgesPuzzleState {
  return { bridges: getBridgesNetwork(board).edges.map(() => 0) };
}
