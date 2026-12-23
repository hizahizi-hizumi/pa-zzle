import {
  type FleetPuzzleBoard,
  type FleetPuzzleDirection,
  type FleetPuzzleMarks,
  type FleetPuzzleShipShape,
  getFleetPuzzleNeighborCell,
} from "@/games/fleet-puzzle/puzzle/board";

/**
 * 船のマスの形。`undecided` は、隣の空白が船か海かで形が変わるか、船どうしがくっついていて1隻の形にならないもの。
 */
export type FleetPuzzleReadShape = FleetPuzzleShipShape | "undecided";

/**
 * `complete` は、両端（1マスの船は四方）が海か盤の外と決まり、もう伸びない船。見えている形で船が続かないと分かる向きも、決まったとみなす。
 * `cellIndices` は左から、または上から並べる。
 */
export type FleetPuzzleShip = {
  cellIndices: readonly number[];
  complete: boolean;
};

export const fleetPuzzleDirections = [
  "left",
  "right",
  "up",
  "down",
] as const satisfies readonly FleetPuzzleDirection[];

const shapeByShipSides = {
  "": "single",
  right: "left",
  left: "right",
  down: "top",
  up: "bottom",
  "left right": "middle",
  "up down": "middle",
} as const satisfies Record<string, FleetPuzzleShipShape>;

/** 見えている形から、船が続かないと分かる向き。途中のマスは、縦か横か分からないので含めない。 */
const closedSidesByShape = {
  left: ["left", "up", "down"],
  right: ["right", "up", "down"],
  top: ["up", "left", "right"],
  bottom: ["down", "left", "right"],
  middle: [],
  single: ["left", "right", "up", "down"],
} as const satisfies Record<
  FleetPuzzleShipShape,
  readonly FleetPuzzleDirection[]
>;

function getGivenShape(
  board: FleetPuzzleBoard,
  cellIndex: number,
): FleetPuzzleShipShape | null {
  const given = board.givens[cellIndex] ?? null;
  return given === "water" ? null : given;
}

function listClosedSides(
  board: FleetPuzzleBoard,
  cellIndex: number,
): readonly FleetPuzzleDirection[] {
  const givenShape = getGivenShape(board, cellIndex);
  return givenShape === null ? [] : closedSidesByShape[givenShape];
}

type SideState = "ship" | "open" | "closed";

function readSide(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  cellIndex: number,
  direction: FleetPuzzleDirection,
): SideState {
  const neighbor = getFleetPuzzleNeighborCell(board.size, cellIndex, direction);
  const mark = neighbor === null ? "water" : marks[neighbor];
  if (mark === "ship") {
    return "ship";
  }
  const closed =
    mark === "water" || listClosedSides(board, cellIndex).includes(direction);
  return closed ? "closed" : "open";
}

function readShapeFromSides(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  cellIndex: number,
): FleetPuzzleReadShape {
  const sides = fleetPuzzleDirections.map((direction) => ({
    direction,
    state: readSide(board, marks, cellIndex, direction),
  }));
  const shipSides = sides
    .filter(({ state }) => state === "ship")
    .map(({ direction }) => direction);
  const shape = (
    shapeByShipSides as Readonly<Record<string, FleetPuzzleShipShape>>
  )[shipSides.join(" ")];
  if (shape === undefined) {
    return "undecided";
  }

  const horizontal = shipSides.some(
    (direction) => direction === "left" || direction === "right",
  );
  const canExtend = sides.some(function canExtendTo({ direction, state }) {
    const alongShip =
      shipSides.length === 0 ||
      horizontal === (direction === "left" || direction === "right");
    return alongShip && state === "open";
  });
  return canExtend ? "undecided" : shape;
}

/** 見えているマスはその形を、置いた船のマスはまわりから読んだ形を返す。船でないマスは `null`。 */
export function readFleetPuzzleShipShapes(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): (FleetPuzzleReadShape | null)[] {
  return marks.map(function readShape(mark, cellIndex) {
    if (mark !== "ship") {
      return null;
    }
    return (
      getGivenShape(board, cellIndex) ??
      readShapeFromSides(board, marks, cellIndex)
    );
  });
}

/** 見えている形では船が続かない向きにある、隣の船のマス。別の船が触れていることになる。 */
export function listFleetPuzzleBlockedShipNeighbors(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  cellIndex: number,
): number[] {
  return listClosedSides(board, cellIndex)
    .map((direction) =>
      getFleetPuzzleNeighborCell(board.size, cellIndex, direction),
    )
    .filter((neighbor) => neighbor !== null)
    .filter((neighbor) => marks[neighbor] === "ship");
}

/** 縦横に続いた船のマス。曲がった形も含む。 */
export function listFleetPuzzleConnectedShipCells(
  size: number,
  marks: FleetPuzzleMarks,
  startIndex: number,
): number[] {
  const connected = new Set([startIndex]);
  // 走査の途中で足したマスも、続けて走査される。
  for (const cellIndex of connected) {
    for (const direction of fleetPuzzleDirections) {
      const neighbor = getFleetPuzzleNeighborCell(size, cellIndex, direction);
      if (neighbor !== null && marks[neighbor] === "ship") {
        connected.add(neighbor);
      }
    }
  }
  return [...connected].sort((left, right) => left - right);
}

function isStraight(size: number, cellIndices: readonly number[]): boolean {
  const rows = new Set(cellIndices.map((index) => Math.floor(index / size)));
  const columns = new Set(cellIndices.map((index) => index % size));
  return rows.size === 1 || columns.size === 1;
}

/** 縦横に続いた船のマスを1隻とする。途中で曲がるものは、船がくっついたものなので含めない。 */
export function listFleetPuzzleShips(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): FleetPuzzleShip[] {
  const visited = new Set<number>();
  const ships: FleetPuzzleShip[] = [];
  marks.forEach(function collectShip(mark, startIndex) {
    if (mark !== "ship" || visited.has(startIndex)) {
      return;
    }
    const cellIndices = listFleetPuzzleConnectedShipCells(
      board.size,
      marks,
      startIndex,
    );
    for (const cellIndex of cellIndices) {
      visited.add(cellIndex);
    }
    if (!isStraight(board.size, cellIndices)) {
      return;
    }

    const complete = cellIndices.every(function isDecidedCell(cellIndex) {
      const shape = readShapeFromSides(board, marks, cellIndex);
      const givenShape = getGivenShape(board, cellIndex);
      return (
        shape !== "undecided" && (givenShape === null || givenShape === shape)
      );
    });
    ships.push({ cellIndices, complete });
  });
  return ships;
}
