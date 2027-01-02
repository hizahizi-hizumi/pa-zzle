import {
  findPipePuzzleNeighborCell,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import {
  getOppositePipeDirection,
  listPipeOpenings,
  type PipeDirection,
  pipeDirections,
} from "@/games/pipe-puzzle/puzzle/pipe";
import { listConnectedPipePuzzleCells } from "@/games/pipe-puzzle/puzzle/rules";

/**
 * このままでは全部に水が届かない形。
 * - `outside`: 盤面の外を向いた口がある。
 * - `facing-ends`: 行き止まりどうしが向き合っている。
 * - `loop`: つながったパイプが輪になっている。
 */
export type PipePuzzleShapeFlaw = "outside" | "facing-ends" | "loop";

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
  switch (flaw) {
    case "outside":
      return pipes.some((kind, cellIndex) =>
        listPipeOpenings(kind, turns[cellIndex]!).some(
          (direction) =>
            findPipePuzzleNeighborCell(board, cellIndex, direction) === null,
        ),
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

/** `cellIndex` のパイプと、`others` のどれかで隣にあるパイプとで、片方だけが相手に口を向けているか。 */
export function isMismatchedWithNeighbors(
  board: PipePuzzleBoard,
  turns: readonly number[],
  cellIndex: number,
  others: readonly number[],
): boolean {
  function faces(from: number, direction: PipeDirection): boolean {
    return listPipeOpenings(board.pipes[from]!, turns[from]!).includes(
      direction,
    );
  }
  return pipeDirections.some((direction) => {
    const neighbor = findPipePuzzleNeighborCell(board, cellIndex, direction);
    return (
      neighbor !== null &&
      others.includes(neighbor) &&
      faces(cellIndex, direction) !==
        faces(neighbor, getOppositePipeDirection(direction))
    );
  });
}
