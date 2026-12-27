import type {
  LoopPuzzleEdgeState,
  LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  findLoopPuzzleEdgeBetween,
  type LoopPuzzleGrid,
} from "@/games/loop-puzzle/puzzle/grid";

export type LoopPuzzleCycleDirection = "forward" | "backward";

/** `cross` の間は線を引かず、× だけを付け外しする。 */
export type LoopPuzzleInputMode = "line" | "cross";

const cycleOrder = [
  null,
  "line",
  "cross",
] as const satisfies readonly LoopPuzzleEdgeState[];

export function getNextLoopPuzzleEdgeState(
  state: LoopPuzzleEdgeState,
  direction: LoopPuzzleCycleDirection,
  inputMode: LoopPuzzleInputMode = "line",
): LoopPuzzleEdgeState {
  if (inputMode === "cross") {
    return state === "cross" ? null : "cross";
  }
  const step = direction === "forward" ? 1 : cycleOrder.length - 1;
  return (
    cycleOrder[(cycleOrder.indexOf(state) + step) % cycleOrder.length] ?? null
  );
}

function replaceEdgeState(
  edgeStates: LoopPuzzleEdgeStates,
  edge: number,
  state: LoopPuzzleEdgeState,
): LoopPuzzleEdgeStates {
  return edgeStates[edge] === state ? edgeStates : edgeStates.with(edge, state);
}

export function cycleLoopPuzzleEdge(
  edgeStates: LoopPuzzleEdgeStates,
  edge: number,
  direction: LoopPuzzleCycleDirection,
  inputMode: LoopPuzzleInputMode = "line",
): LoopPuzzleEdgeStates {
  const state = edgeStates[edge];
  return state === undefined
    ? edgeStates
    : replaceEdgeState(
        edgeStates,
        edge,
        getNextLoopPuzzleEdgeState(state, direction, inputMode),
      );
}

/** 1回のなぞり。`replacedStates[i]` は、`dots[i]` から `dots[i + 1]` へなぞる前の辺の状態。 */
export type LoopPuzzleStroke = {
  dots: readonly number[];
  replacedStates: readonly LoopPuzzleEdgeState[];
};

export type LoopPuzzleStrokeStep = {
  edgeStates: LoopPuzzleEdgeStates;
  stroke: LoopPuzzleStroke;
};

export function startLoopPuzzleStroke(dot: number): LoopPuzzleStroke {
  return { dots: [dot], replacedStates: [] };
}

function getTracedEdgeState(
  state: LoopPuzzleEdgeState,
  inputMode: LoopPuzzleInputMode,
): LoopPuzzleEdgeState {
  return inputMode === "line" ? "line" : (state ?? "cross");
}

/** 隣の点へ進むと間の辺を変え、直前にいた点へ戻ると最後の1本をなぞる前の状態に戻す。隣でない点へは進まない。 */
export function moveLoopPuzzleStroke(
  grid: LoopPuzzleGrid,
  { edgeStates, stroke }: LoopPuzzleStrokeStep,
  dot: number,
  inputMode: LoopPuzzleInputMode = "line",
): LoopPuzzleStrokeStep {
  const current = stroke.dots.at(-1);
  const edge =
    current === undefined
      ? null
      : findLoopPuzzleEdgeBetween(grid, current, dot);
  const state = edge === null ? undefined : edgeStates[edge];
  if (edge === null || state === undefined) {
    return { edgeStates, stroke };
  }

  if (stroke.dots.at(-2) === dot) {
    return {
      edgeStates: replaceEdgeState(
        edgeStates,
        edge,
        stroke.replacedStates.at(-1) ?? null,
      ),
      stroke: {
        dots: stroke.dots.slice(0, -1),
        replacedStates: stroke.replacedStates.slice(0, -1),
      },
    };
  }
  return {
    edgeStates: replaceEdgeState(
      edgeStates,
      edge,
      getTracedEdgeState(state, inputMode),
    ),
    stroke: {
      dots: [...stroke.dots, dot],
      replacedStates: [...stroke.replacedStates, state],
    },
  };
}
