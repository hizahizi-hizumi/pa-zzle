import {
  type FleetPuzzleBoard,
  type FleetPuzzleDirection,
  type FleetPuzzleGiven,
  type FleetPuzzleLine,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  getFleetPuzzleLineClue,
  getFleetPuzzleNeighborCell,
  listFleetPuzzleLineCells,
  listFleetPuzzleLines,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  countFleetPuzzleFleet,
  type FleetPuzzleClueState,
  type FleetPuzzleFleetCount,
  findFleetPuzzleRuleViolations,
  getFleetPuzzleClueState,
  listFleetPuzzleFoundShips,
  readFleetPuzzleImpliedWater,
} from "@/games/fleet-puzzle/puzzle/rules";
import {
  type FleetPuzzleReadShape,
  fleetPuzzleDirections,
  listFleetPuzzleConnectedShipCells,
  readFleetPuzzleShipShapes,
} from "@/games/fleet-puzzle/puzzle/ships";

export type FleetPuzzleShipCellView = {
  shape: FleetPuzzleReadShape;
  /** 船のマスが隣り合う向き。 */
  connectedSides: readonly FleetPuzzleDirection[];
  /** 両端が決まり、一覧の船として見つかった船のマス。 */
  found: boolean;
  /** 決まりに反している船の、反し方。`misplaced` は、くっついているか長すぎる船。`surplus` は、同じ長さが一覧より多い船。 */
  violation: "misplaced" | "surplus" | null;
};

export type FleetPuzzleCellView = {
  given: FleetPuzzleGiven | null;
  mark: FleetPuzzleMark;
  ship: FleetPuzzleShipCellView | null;
};

export type FleetPuzzleLineView = {
  line: FleetPuzzleLine;
  clue: number;
  state: FleetPuzzleClueState;
  /** 数字を押すと海になる空白が残っている。 */
  fillable: boolean;
};

export type FleetPuzzleFleetView = FleetPuzzleFleetCount & {
  /** 盤面に、この長さの船が多すぎるか、いちばん長いこの長さより長い船がある。 */
  violated: boolean;
};

export type FleetPuzzleBoardView = {
  size: number;
  cells: readonly FleetPuzzleCellView[];
  lines: readonly FleetPuzzleLineView[];
  fleet: readonly FleetPuzzleFleetView[];
  touchingPairs: readonly (readonly [number, number])[];
  overlongRuns: readonly (readonly number[])[];
};

/**
 * なぞっている途中の船に知らせを反応させないため、置いてある物は `marks` から、知らせは指を離した操作までの `committedMarks` から読む。
 * 見つけた船は、隣に船を置いても、それが知らせに数えられるまでは形を変えず、置いた船ともつなげない。
 */
export function createFleetPuzzleBoardView(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  committedMarks: FleetPuzzleMarks = marks,
): FleetPuzzleBoardView {
  const { size } = board;
  const impliedWater = readFleetPuzzleImpliedWater(board, committedMarks);
  const foundCells = new Set(
    listFleetPuzzleFoundShips(board, committedMarks)
      // なぞりで消しかけている船は、残ったマスを見つけた船として見せない。
      .filter((ship) => ship.every((cellIndex) => marks[cellIndex] === "ship"))
      .flat(),
  );
  const foundShapes = readFleetPuzzleShipShapes(board, impliedWater);
  // 見つけた船との境いは、まだ船か海か決まらない所として読む。
  const otherShapes = readFleetPuzzleShipShapes(
    board,
    marks.map((mark, cellIndex) => {
      if (foundCells.has(cellIndex)) {
        return null;
      }
      return mark ?? (impliedWater[cellIndex] === "water" ? "water" : null);
    }),
  );
  const violations = findFleetPuzzleRuleViolations(board, committedMarks);
  const misplacedCells = new Set(
    [...violations.touchingPairs, ...violations.overlongRuns]
      .flat()
      .flatMap((cellIndex) =>
        listFleetPuzzleConnectedShipCells(size, committedMarks, cellIndex),
      ),
  );
  const surplusCells = new Set(violations.surplusShips.flat());
  const surplusLengths = new Set(
    violations.surplusShips.map(({ length }) => length),
  );
  const longestLength = Math.max(...board.fleet);

  function getViolation(
    cellIndex: number,
  ): FleetPuzzleShipCellView["violation"] {
    if (misplacedCells.has(cellIndex)) {
      return "misplaced";
    }
    return surplusCells.has(cellIndex) ? "surplus" : null;
  }

  function listConnectedSides(cellIndex: number): FleetPuzzleDirection[] {
    return fleetPuzzleDirections.filter(function isConnected(direction) {
      const neighbor = getFleetPuzzleNeighborCell(size, cellIndex, direction);
      return (
        neighbor !== null &&
        marks[neighbor] === "ship" &&
        foundCells.has(neighbor) === foundCells.has(cellIndex)
      );
    });
  }

  return {
    size,
    cells: marks.map(function createCellView(mark, cellIndex) {
      const shapes = foundCells.has(cellIndex) ? foundShapes : otherShapes;
      const shape = shapes[cellIndex] ?? null;
      return {
        given: board.givens[cellIndex] ?? null,
        mark,
        ship:
          shape === null
            ? null
            : {
                shape,
                connectedSides: listConnectedSides(cellIndex),
                found: foundCells.has(cellIndex),
                violation: getViolation(cellIndex),
              },
      };
    }),
    lines: listFleetPuzzleLines(size).map(function createLineView(line) {
      const state = getFleetPuzzleClueState(board, committedMarks, line);
      return {
        line,
        clue: getFleetPuzzleLineClue(board, line),
        state,
        fillable:
          state === "exact" &&
          listFleetPuzzleLineCells(size, line).some(
            (cellIndex) => marks[cellIndex] === null,
          ),
      };
    }),
    fleet: countFleetPuzzleFleet(board, committedMarks).map((count) => ({
      ...count,
      violated:
        surplusLengths.has(count.length) ||
        (count.length === longestLength && violations.overlongRuns.length > 0),
    })),
    touchingPairs: violations.touchingPairs,
    overlongRuns: violations.overlongRuns,
  };
}
