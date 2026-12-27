import type {
  IceFloorMazeBoard,
  IceFloorMazeCell,
} from "@/games/ice-floor-maze/puzzle/board";

export type IceFloorMazeStateCell =
  | Exclude<IceFloorMazeCell, "sliding-block">
  | "water"
  | "snow-mound";

export type IceFloorMazeState = {
  position: number;
  cells: readonly IceFloorMazeStateCell[];
  blocks: readonly number[];
};

const noBlocks: readonly number[] = [];

export function createIceFloorMazeInitialState(
  board: IceFloorMazeBoard,
  start: number,
): IceFloorMazeState {
  if (!board.cells.includes("sliding-block")) {
    return {
      position: start,
      cells: board.cells as readonly IceFloorMazeStateCell[],
      blocks: noBlocks,
    };
  }
  return {
    position: start,
    cells: board.cells.map(
      (cell): IceFloorMazeStateCell =>
        cell === "sliding-block" ? "ice" : cell,
    ),
    blocks: board.cells.flatMap((cell, cellIndex) =>
      cell === "sliding-block" ? [cellIndex] : [],
    ),
  };
}

function isSameCellList<T>(left: readonly T[], right: readonly T[]): boolean {
  return (
    left === right ||
    (left.length === right.length &&
      left.every((value, index) => value === right[index]))
  );
}

export function isSameIceFloorMazeState(
  left: IceFloorMazeState,
  right: IceFloorMazeState,
): boolean {
  return (
    left.position === right.position &&
    isSameCellList(left.cells, right.cells) &&
    isSameCellList(left.blocks, right.blocks)
  );
}
