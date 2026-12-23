import {
  countLoopPuzzleEdges,
  type LoopPuzzleGrid,
} from "@/games/loop-puzzle/puzzle/grid";

/** `cross` は線を引かないと決めた印。 */
export type LoopPuzzleEdgeState = "line" | "cross" | null;

/** 辺の番号の順に並べる。 */
export type LoopPuzzleEdgeStates = readonly LoopPuzzleEdgeState[];

export function createEmptyLoopPuzzleEdgeStates(
  grid: LoopPuzzleGrid,
): LoopPuzzleEdgeState[] {
  return Array.from({ length: countLoopPuzzleEdges(grid) }, () => null);
}

export function countLoopPuzzleLines(edgeStates: LoopPuzzleEdgeStates): number {
  return edgeStates.filter((state) => state === "line").length;
}
