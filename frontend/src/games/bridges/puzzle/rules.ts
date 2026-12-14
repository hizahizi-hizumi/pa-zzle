import {
  BRIDGES_MAXIMUM_BRIDGE_COUNT,
  type BridgesBoard,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import type { BridgesPuzzleState } from "@/games/bridges/puzzle/state";

export type BridgesIslandStatus = "short" | "exact" | "over";

export function countBridgesIslandBridges(
  board: BridgesBoard,
  state: BridgesPuzzleState,
): number[] {
  const { islandEdges } = getBridgesNetwork(board);
  return islandEdges.map((edges) =>
    edges.reduce((total, edge) => total + state.bridges[edge]!, 0),
  );
}

export function listBridgesIslandStatuses(
  board: BridgesBoard,
  state: BridgesPuzzleState,
): BridgesIslandStatus[] {
  return countBridgesIslandBridges(board, state).map(
    function compareWithClue(count, island) {
      const { clue } = board.islands[island]!;
      if (count < clue) return "short";
      return count === clue ? "exact" : "over";
    },
  );
}

export function listBridgesIslandGroups(
  board: BridgesBoard,
  state: BridgesPuzzleState,
): number[][] {
  const { edges, islandEdges } = getBridgesNetwork(board);
  const grouped = new Set<number>();
  const groups: number[][] = [];
  for (const [start] of board.islands.entries()) {
    if (grouped.has(start)) {
      continue;
    }
    const group = [start];
    grouped.add(start);
    for (let index = 0; index < group.length; index += 1) {
      const island = group[index]!;
      for (const edgeIndex of islandEdges[island]!) {
        const { from, to } = edges[edgeIndex]!;
        const other = from === island ? to : from;
        if (state.bridges[edgeIndex] !== 0 && !grouped.has(other)) {
          grouped.add(other);
          group.push(other);
        }
      }
    }
    groups.push(group.sort((left, right) => left - right));
  }
  return groups;
}

export function areBridgesIslandsConnected(
  board: BridgesBoard,
  state: BridgesPuzzleState,
): boolean {
  return listBridgesIslandGroups(board, state).length <= 1;
}

export function countBridgesSeparatedIslandGroups(
  board: BridgesBoard,
  state: BridgesPuzzleState,
  islandStatuses: readonly BridgesIslandStatus[],
): number | null {
  if (!islandStatuses.every((status) => status === "exact")) {
    return null;
  }
  const groupCount = listBridgesIslandGroups(board, state).length;
  return groupCount > 1 ? groupCount : null;
}

/** 数字を満たした組から外へ橋を足すと必ず数字を超える。 */
export function findBridgesClosedGroups(
  board: BridgesBoard,
  state: BridgesPuzzleState,
): number[][] {
  const statuses = listBridgesIslandStatuses(board, state);
  return listBridgesIslandGroups(board, state).filter(
    (group) =>
      group.length < board.islands.length &&
      group.every((island) => statuses[island] === "exact"),
  );
}

function areBridgesPlacementsValid(
  board: BridgesBoard,
  state: BridgesPuzzleState,
): boolean {
  const { edges, crossingEdges } = getBridgesNetwork(board);
  return (
    state.bridges.length === edges.length &&
    state.bridges.every(
      (count, edge) =>
        Number.isInteger(count) &&
        count >= 0 &&
        count <= BRIDGES_MAXIMUM_BRIDGE_COUNT &&
        (count === 0 ||
          crossingEdges[edge]!.every(
            (crossing) => state.bridges[crossing] === 0,
          )),
    )
  );
}

/** 入力処理に頼らず規則で検査する。一意解の問題なので保存した解と照合する必要はない。 */
export function isBridgesSolved(
  board: BridgesBoard,
  state: BridgesPuzzleState,
): boolean {
  return (
    areBridgesPlacementsValid(board, state) &&
    listBridgesIslandStatuses(board, state).every(
      (status) => status === "exact",
    ) &&
    areBridgesIslandsConnected(board, state)
  );
}
