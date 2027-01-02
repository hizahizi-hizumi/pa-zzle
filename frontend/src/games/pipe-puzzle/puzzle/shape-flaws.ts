import {
  findPipePuzzleNeighborCell,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import { listPipeOpenings } from "@/games/pipe-puzzle/puzzle/pipe";
import { listConnectedPipePuzzleCells } from "@/games/pipe-puzzle/puzzle/rules";

/**
 * このままでは全部に水が届かない形。
 * - `outside`: 盤面の外を向いた口がある。
 * - `unanswered`: 隣のパイプを向いているのに、隣から向き合う口の無い口がある。
 * - `facing-ends`: 行き止まりどうしが向き合っている。
 * - `loop`: つながったパイプが輪になっている。
 */
export type PipePuzzleShapeFlaw =
  | "outside"
  | "unanswered"
  | "facing-ends"
  | "loop";

/** つながりの端にあるパイプを除き続けて、残るパイプがあるか。 */
function hasLoop(connections: readonly (readonly number[])[]): boolean {
  const remaining = new Set(connections.keys());
  let ends: number[];
  do {
    ends = [...remaining].filter(
      (cellIndex) =>
        connections[cellIndex]!.filter((other) => remaining.has(other)).length <
        2,
    );
    for (const cellIndex of ends) {
      remaining.delete(cellIndex);
    }
  } while (ends.length > 0);
  return remaining.size > 0;
}

export function hasPipePuzzleShapeFlaw(
  board: PipePuzzleBoard,
  turns: readonly number[],
  flaw: PipePuzzleShapeFlaw,
): boolean {
  const { pipes } = board;
  const connections = pipes.map((_, cellIndex) =>
    listConnectedPipePuzzleCells(board, turns, cellIndex),
  );
  const facedCells = pipes.map((kind, cellIndex) =>
    listPipeOpenings(kind, turns[cellIndex]!).map((direction) =>
      findPipePuzzleNeighborCell(board, cellIndex, direction),
    ),
  );
  switch (flaw) {
    case "outside":
      return facedCells.some((faced) => faced.includes(null));
    case "unanswered":
      return facedCells.some(
        (faced, cellIndex) =>
          faced.filter((neighbor) => neighbor !== null).length >
          connections[cellIndex]!.length,
      );
    case "facing-ends":
      return connections.some(
        (connected, cellIndex) =>
          pipes[cellIndex] === "end" &&
          connected.some((neighbor) => pipes[neighbor] === "end"),
      );
    case "loop":
      return hasLoop(connections);
  }
}
