import { useEffect, useState } from "react";

import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeBetween,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";
import { STATE_MARK_DELAY_MS } from "@/games/pearl-loop/ui/board/state-mark-timing";

/** 輪のマスを、たどった順に並べる。 */
type LoopCells = readonly number[];

type ShownThreads = {
  board: PearlLoopGrid;
  edgeStates: PearlLoopEdgeStates;
  /** 盤面を最後に変えた操作が、糸を消したか。 */
  threadErased: boolean;
};

const LOOP_SEPARATOR = "|";
const CELL_SEPARATOR = " ";

function toLoopKeys(loops: readonly LoopCells[]): string {
  return loops.map((cells) => cells.join(CELL_SEPARATOR)).join(LOOP_SEPARATOR);
}

function parseLoopKeys(loopKeys: string): LoopCells[] {
  return loopKeys === ""
    ? []
    : loopKeys
        .split(LOOP_SEPARATOR)
        .map((loopKey) => loopKey.split(CELL_SEPARATOR).map(Number));
}

function isLoopThreaded(
  cells: LoopCells,
  { board, edgeStates }: ShownThreads,
): boolean {
  return cells.every(function isThreadedToNext(cell, index) {
    const next = cells[(index + 1) % cells.length] ?? cell;
    const edge = findPearlLoopEdgeBetween(board, cell, next);
    return edge !== null && edgeStates[edge] === "thread";
  });
}

/**
 * `STATE_MARK_DELAY_MS` の間続いた輪だけを返す。初めて描くときからある輪は、待たずに返す。
 * 返した輪は、糸を足して輪でなくなっても、同じ時間だけ返し続ける。糸を消したときは、待たずに外す。
 */
export function useSettledLoops(
  loops: readonly LoopCells[],
  shownThreads: ShownThreads,
): readonly LoopCells[] {
  const loopKeys = toLoopKeys(loops);
  const [settledLoopKeys, setSettledLoopKeys] = useState(loopKeys);

  useEffect(() => {
    if (loopKeys === settledLoopKeys) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledLoopKeys(loopKeys),
      STATE_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [loopKeys, settledLoopKeys]);

  const currentLoopKeys = new Set(loops.map((cells) => toLoopKeys([cells])));
  return parseLoopKeys(settledLoopKeys).filter(
    (cells) =>
      currentLoopKeys.has(toLoopKeys([cells])) ||
      (!shownThreads.threadErased && isLoopThreaded(cells, shownThreads)),
  );
}
