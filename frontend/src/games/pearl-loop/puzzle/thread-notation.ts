import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeToward,
  type PearlLoopDirection,
  type PearlLoopGrid,
  pearlLoopDirections,
} from "@/games/pearl-loop/puzzle/grid";

/** 糸の形を罫線の文字で書く記法。`╵╶╷╴` は糸の端、`・` は糸の無いマス。 */
const directionsByNotation = {
  "・": [],
  "╵": ["up"],
  "╶": ["right"],
  "╷": ["down"],
  "╴": ["left"],
  "│": ["up", "down"],
  "─": ["right", "left"],
  "└": ["up", "right"],
  "┌": ["right", "down"],
  "┐": ["down", "left"],
  "┘": ["up", "left"],
  "├": ["up", "right", "down"],
  "┬": ["right", "down", "left"],
  "┤": ["up", "down", "left"],
  "┴": ["up", "right", "left"],
  "┼": ["up", "right", "down", "left"],
} as const satisfies Record<string, readonly PearlLoopDirection[]>;

function isThreadNotation(
  value: string,
): value is keyof typeof directionsByNotation {
  return Object.hasOwn(directionsByNotation, value);
}

function parseDirections(notation: string): readonly PearlLoopDirection[] {
  if (!isThreadNotation(notation)) {
    throw new RangeError(`Unknown pearl loop thread notation: ${notation}`);
  }
  return directionsByNotation[notation];
}

/** となりのマスと糸がつながらない書き方は受け付けない。 */
export function parsePearlLoopThreads(
  rows: readonly string[],
): PearlLoopEdgeStates {
  const grid: PearlLoopGrid = {
    columns: Array.from(rows[0] ?? "").length,
    rows: rows.length,
  };
  const cellRows = rows.map((row) => Array.from(row, parseDirections));
  if (cellRows.some((cells) => cells.length !== grid.columns)) {
    throw new RangeError("Pearl loop thread rows must have the same length");
  }

  const reachCounts = createEmptyPearlLoopEdgeStates(grid).map(() => 0);
  cellRows.flat().forEach(function reachNeighbors(directions, cell) {
    for (const direction of pearlLoopDirections) {
      if (!directions.includes(direction)) {
        continue;
      }
      const edge = findPearlLoopEdgeToward(grid, cell, direction);
      if (edge === null) {
        throw new RangeError("Pearl loop thread must stay inside the board");
      }
      reachCounts[edge] = (reachCounts[edge] ?? 0) + 1;
    }
  });
  return reachCounts.map(function toEdgeState(reachCount) {
    if (reachCount === 1) {
      throw new RangeError("Pearl loop thread must join both cells");
    }
    return reachCount === 0 ? null : "thread";
  });
}
