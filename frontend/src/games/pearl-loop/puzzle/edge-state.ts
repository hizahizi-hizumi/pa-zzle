import {
  countPearlLoopEdges,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";

/** `cross` は、糸を通さないと決めた所に遊ぶ人が付ける印。ルールの判定には使わない。 */
export type PearlLoopEdgeState = "thread" | "cross" | null;

/** 辺の番号の順に並べる。 */
export type PearlLoopEdgeStates = readonly PearlLoopEdgeState[];

export function createEmptyPearlLoopEdgeStates(
  grid: PearlLoopGrid,
): PearlLoopEdgeStates {
  return Array<PearlLoopEdgeState>(countPearlLoopEdges(grid)).fill(null);
}

export function haveSamePearlLoopEdges(
  one: PearlLoopEdgeStates,
  other: PearlLoopEdgeStates,
): boolean {
  return one.every((state, edge) => state === other[edge]);
}
