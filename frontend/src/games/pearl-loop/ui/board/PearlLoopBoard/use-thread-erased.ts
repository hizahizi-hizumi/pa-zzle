import { useState } from "react";

import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";

/** 盤面を最後に変えた操作が、糸を1本でも消したか。 */
export function useThreadErased(edgeStates: PearlLoopEdgeStates): boolean {
  const [last, setLast] = useState({ edgeStates, erased: false });
  if (last.edgeStates === edgeStates) {
    return last.erased;
  }
  const erased = last.edgeStates.some(
    (state, edge) => state === "thread" && edgeStates[edge] !== "thread",
  );
  setLast({ edgeStates, erased });
  return erased;
}
