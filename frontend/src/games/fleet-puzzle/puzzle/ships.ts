import {
  type FleetPuzzleBoard,
  type FleetPuzzleDirection,
  type FleetPuzzleMarks,
  type FleetPuzzleShipShape,
  getFleetPuzzleNeighborCell,
} from "@/games/fleet-puzzle/puzzle/board";

/** 船のマスの形。`bent` は、途中で曲がった船のマス。 */
export type FleetPuzzleReadShape = FleetPuzzleShipShape | "bent";

export type FleetPuzzleShipCell = {
  shape: FleetPuzzleReadShape;
  /** 同じ船のマスが隣り合う向き。 */
  connectedSides: readonly FleetPuzzleDirection[];
};

/**
 * `complete` は、両端（1マスの船は四方）が海か盤の外と決まり、もう伸びない船。見えている形で船が続かないと分かる向きも、決まったとみなす。
 * `cellIndices` は左から、または上から並べる。
 */
export type FleetPuzzleShip = {
  cellIndices: readonly number[];
  complete: boolean;
};

const fleetPuzzleDirections = [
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

const oppositeDirections = {
  left: "right",
  right: "left",
  up: "down",
  down: "up",
} as const satisfies Record<FleetPuzzleDirection, FleetPuzzleDirection>;

export function isHorizontalFleetPuzzleDirection(
  direction: FleetPuzzleDirection,
): boolean {
  return direction === "left" || direction === "right";
}

/** 船のマスが隣り合う向きから決まる形。縦と横の両方へ続くときは `null`。 */
function getStraightShape(
  shipSides: readonly FleetPuzzleDirection[],
): FleetPuzzleShipShape | null {
  const shapes: Readonly<Record<string, FleetPuzzleShipShape>> =
    shapeByShipSides;
  return shapes[shipSides.join(" ")] ?? null;
}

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

/** まわりのマスだけから決まる形。まだ伸びるかもしれないマスと、船が曲がるマスは `null`。 */
function readDecidedShape(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  cellIndex: number,
): FleetPuzzleShipShape | null {
  const sides = fleetPuzzleDirections.map((direction) => ({
    direction,
    state: readSide(board, marks, cellIndex, direction),
  }));
  const shipSides = sides
    .filter(({ state }) => state === "ship")
    .map(({ direction }) => direction);
  const shape = getStraightShape(shipSides);
  if (shape === null) {
    return null;
  }

  const horizontal = shipSides.some(isHorizontalFleetPuzzleDirection);
  const canExtend = sides.some(function canExtendTo({ direction, state }) {
    const alongShip =
      shipSides.length === 0 ||
      horizontal === isHorizontalFleetPuzzleDirection(direction);
    return alongShip && state === "open";
  });
  return canExtend ? null : shape;
}

/** 見えている形で船が続かないと分かる向きの隣は、別の船なので含めない。 */
function listConnectedSides(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  cellIndex: number,
): FleetPuzzleDirection[] {
  const closedSides = listClosedSides(board, cellIndex);
  return fleetPuzzleDirections.filter(function isConnected(direction) {
    const neighbor = getFleetPuzzleNeighborCell(
      board.size,
      cellIndex,
      direction,
    );
    return (
      neighbor !== null &&
      marks[neighbor] === "ship" &&
      !closedSides.includes(direction) &&
      !listClosedSides(board, neighbor).includes(oppositeDirections[direction])
    );
  });
}

/**
 * 船のマスごとの形を、続いて置いてある船のマスだけから読む。船でないマスは `null`。
 * 見えているマスは、いつも見えている形のままにする。
 */
export function readFleetPuzzleShipCells(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): (FleetPuzzleShipCell | null)[] {
  const connections = marks.map((mark, cellIndex) =>
    mark === "ship"
      ? { connectedSides: listConnectedSides(board, marks, cellIndex) }
      : null,
  );
  const bentCells = new Set(
    listFleetPuzzleShipGroups(board.size, connections)
      .filter((group) => !isStraight(board.size, group))
      .flat(),
  );
  return connections.map(function readShipCell(connection, cellIndex) {
    if (connection === null) {
      return null;
    }
    const { connectedSides } = connection;
    const placedShape = bentCells.has(cellIndex)
      ? null
      : getStraightShape(connectedSides);
    return {
      shape: getGivenShape(board, cellIndex) ?? placedShape ?? "bent",
      connectedSides,
    };
  });
}

/** 同じ船のマスを、左上から見つかる順に、1隻ずつのまとまりにする。船でないマスは `null` とする。 */
export function listFleetPuzzleShipGroups(
  size: number,
  shipCells: readonly (Pick<FleetPuzzleShipCell, "connectedSides"> | null)[],
): number[][] {
  const grouped = new Set<number>();
  return shipCells.flatMap(function collectGroup(shipCell, startIndex) {
    if (shipCell === null || grouped.has(startIndex)) {
      return [];
    }
    const group = new Set([startIndex]);
    // 走査の途中で足したマスも、続けて走査される。
    for (const cellIndex of group) {
      for (const direction of shipCells[cellIndex]?.connectedSides ?? []) {
        const neighbor = getFleetPuzzleNeighborCell(size, cellIndex, direction);
        if (neighbor !== null) {
          group.add(neighbor);
        }
      }
      grouped.add(cellIndex);
    }
    return [[...group].sort((left, right) => left - right)];
  });
}

const wholeShipEnds: readonly string[] = [
  "single single",
  "left right",
  "top bottom",
];

/**
 * 両端のそろった、まっすぐな1隻か。曲がった船と、見えているマスで切れていて先へ続く船は含めない。
 * `shapes` は、左上から並べた1隻のマスの形。
 */
export function isWholeFleetPuzzleShip(
  shapes: readonly (FleetPuzzleReadShape | undefined)[],
): boolean {
  return (
    wholeShipEnds.includes(`${shapes[0]} ${shapes.at(-1)}`) &&
    !shapes.includes("bent")
  );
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
      const shape = readDecidedShape(board, marks, cellIndex);
      const givenShape = getGivenShape(board, cellIndex);
      return shape !== null && (givenShape === null || givenShape === shape);
    });
    ships.push({ cellIndices, complete });
  });
  return ships;
}
