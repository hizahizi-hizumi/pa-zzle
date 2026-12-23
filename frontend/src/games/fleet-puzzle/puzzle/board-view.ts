import {
  type FleetPuzzleBoard,
  type FleetPuzzleDirection,
  type FleetPuzzleLine,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  getFleetPuzzleLineClue,
  getFleetPuzzleNeighborCell,
  listFleetPuzzleLines,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  countFleetPuzzleFleet,
  type FleetPuzzleClueState,
  type FleetPuzzleFleetCount,
  findFleetPuzzleRuleViolations,
  getFleetPuzzleClueState,
} from "@/games/fleet-puzzle/puzzle/rules";
import {
  type FleetPuzzleReadShape,
  fleetPuzzleDirections,
  readFleetPuzzleShipShapes,
} from "@/games/fleet-puzzle/puzzle/ships";

/** 船のマスの形と、船のマスが隣り合う向き。 */
export type FleetPuzzleShipCellView = {
  shape: FleetPuzzleReadShape;
  connectedSides: readonly FleetPuzzleDirection[];
};

export type FleetPuzzleCellView = {
  given: boolean;
  mark: FleetPuzzleMark;
  ship: FleetPuzzleShipCellView | null;
  /** くっつき・長すぎる船・多すぎる船のどれかに当たる。 */
  violating: boolean;
};

export type FleetPuzzleLineView = {
  line: FleetPuzzleLine;
  clue: number;
  state: FleetPuzzleClueState;
};

export type FleetPuzzleBoardView = {
  size: number;
  cells: readonly FleetPuzzleCellView[];
  lines: readonly FleetPuzzleLineView[];
  fleet: readonly FleetPuzzleFleetCount[];
};

export function createFleetPuzzleBoardView(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): FleetPuzzleBoardView {
  const shapes = readFleetPuzzleShipShapes(board, marks);
  const { touchingCellIndices, overlongRuns, surplusShips } =
    findFleetPuzzleRuleViolations(board, marks);
  const violating = new Set([
    ...touchingCellIndices,
    ...overlongRuns.flat(),
    ...surplusShips.flat(),
  ]);

  function listConnectedSides(cellIndex: number): FleetPuzzleDirection[] {
    return fleetPuzzleDirections.filter(function isConnected(direction) {
      const neighbor = getFleetPuzzleNeighborCell(
        board.size,
        cellIndex,
        direction,
      );
      return neighbor !== null && marks[neighbor] === "ship";
    });
  }

  return {
    size: board.size,
    cells: marks.map(function createCellView(mark, cellIndex) {
      const shape = shapes[cellIndex] ?? null;
      return {
        given: board.givens[cellIndex] !== null,
        mark,
        ship:
          shape === null
            ? null
            : { shape, connectedSides: listConnectedSides(cellIndex) },
        violating: violating.has(cellIndex),
      };
    }),
    lines: listFleetPuzzleLines(board.size).map((line) => ({
      line,
      clue: getFleetPuzzleLineClue(board, line),
      state: getFleetPuzzleClueState(board, marks, line),
    })),
    fleet: countFleetPuzzleFleet(board, marks),
  };
}
