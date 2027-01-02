import {
  type BridgesBoard,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import {
  CLEAR_LEAD_MS,
  CLEAR_SPREAD_MS,
  getClearSpreadDelayMs,
} from "@/games/play-motion";

export function listClearWaveDepths(
  board: BridgesBoard,
  bridges: readonly BridgeCount[],
  originEdge: number | null = null,
): (number | null)[] {
  const { edges, islandEdges } = getBridgesNetwork(board);
  const origin = originEdge === null ? undefined : edges[originEdge];
  const queue = origin === undefined ? [0] : [origin.from, origin.to];
  const depths: (number | null)[] = board.islands.map(() => null);
  for (const island of queue) {
    depths[island] = 0;
  }
  for (let head = 0; head < queue.length; head += 1) {
    const island = queue[head]!;
    for (const edge of islandEdges[island]!) {
      const { from, to } = edges[edge]!;
      const other = from === island ? to : from;
      if (bridges[edge] !== 0 && depths[other] === null) {
        depths[other] = depths[island]! + 1;
        queue.push(other);
      }
    }
  }
  return depths;
}

export type ClearWaveTiming = {
  depthStartMs: readonly number[];
  stepMs: number;
  allLitMs: number;
};

/** 盤面の動きとクリア音が同じ時間割で揃うよう、ここに置いて両方から使う。 */
export function getClearWaveTiming(
  board: BridgesBoard,
  bridges: readonly BridgeCount[],
  originEdge: number | null = null,
): ClearWaveTiming {
  const deepest = Math.max(
    0,
    ...listClearWaveDepths(board, bridges, originEdge).map(
      (depth) => depth ?? 0,
    ),
  );
  const stepMs = CLEAR_SPREAD_MS / Math.max(1, deepest);
  const depthStartMs = Array.from({ length: deepest + 1 }, (_, depth) =>
    getClearSpreadDelayMs(depth, deepest),
  );
  return { depthStartMs, stepMs, allLitMs: CLEAR_LEAD_MS + CLEAR_SPREAD_MS };
}
