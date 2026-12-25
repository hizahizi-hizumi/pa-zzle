import {
  type FleetPuzzleBoard,
  type FleetPuzzleLine,
  type FleetPuzzleMarks,
  fillFleetPuzzleBlanks,
  getFleetPuzzleLineClue,
  listFleetPuzzleDiagonalCells,
  listFleetPuzzleLineCells,
  listFleetPuzzleLines,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  isWholeFleetPuzzleShip,
  listFleetPuzzleBlockedShipNeighbors,
  listFleetPuzzleShipGroups,
  listFleetPuzzleShips,
  readFleetPuzzleShipCells,
} from "@/games/fleet-puzzle/puzzle/ships";

export type FleetPuzzleClueState = "short" | "exact" | "over";

export type FleetPuzzleRuleViolations = {
  /** 接している船のマスの組。 */
  touchingPairs: readonly (readonly [number, number])[];
  overfilledLines: readonly FleetPuzzleLine[];
  /** 最長の船より長く続いた船のマスの並び。 */
  overlongRuns: readonly (readonly number[])[];
  /** 両端の決まった船が一覧の数より多い長さの、その船すべて。 */
  surplusShips: readonly (readonly number[])[];
};

type FleetPuzzleFleetCount = {
  length: number;
  requiredCount: number;
  /** 両端の決まった船の数。 */
  completeCount: number;
  /** 両端が決まったかによらず、盤面に軍艦の姿で見えている船の数。 */
  shownCount: number;
};

export function countFleetPuzzleLineShipCells(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  line: FleetPuzzleLine,
): number {
  return listFleetPuzzleLineCells(board.size, line).filter(
    (cellIndex) => marks[cellIndex] === "ship",
  ).length;
}

export function getFleetPuzzleClueState(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  line: FleetPuzzleLine,
): FleetPuzzleClueState {
  const shipCellCount = countFleetPuzzleLineShipCells(board, marks, line);
  const clue = getFleetPuzzleLineClue(board, line);
  if (shipCellCount < clue) {
    return "short";
  }
  return shipCellCount === clue ? "exact" : "over";
}

function listTouchingPairs(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): (readonly [number, number])[] {
  return marks.flatMap(function listPairsFrom(mark, cellIndex) {
    if (mark !== "ship") {
      return [];
    }
    // 直角に曲がった形にも、斜めに接する2マスが必ずある。
    const diagonals = listFleetPuzzleDiagonalCells(board.size, cellIndex)
      .filter((diagonalIndex) => diagonalIndex > cellIndex)
      .filter((diagonalIndex) => marks[diagonalIndex] === "ship");
    const blocked = listFleetPuzzleBlockedShipNeighbors(
      board,
      marks,
      cellIndex,
    );
    return [...diagonals, ...blocked].map(
      (touchedIndex) => [cellIndex, touchedIndex] as const,
    );
  });
}

/**
 * 船の数が数字に届いた行・列の空白は、海を塗っていなくても船ではないので、海として読む。
 * 船だけを置いて解く人にも、船の端が決まったことを読めるようにするため。
 * 数字より多い行・列も含め、船を足したときに、決まっていた端が決まらない形へ戻らないようにする。
 */
function readFleetPuzzleImpliedWater(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): FleetPuzzleMarks {
  const impliedCells = new Set(
    listFleetPuzzleLines(board.size)
      .filter((line) => getFleetPuzzleClueState(board, marks, line) !== "short")
      .flatMap((line) => listFleetPuzzleLineCells(board.size, line)),
  );
  return marks.map((mark, cellIndex) =>
    mark === null && impliedCells.has(cellIndex) ? "water" : mark,
  );
}

function listLineRuns(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  line: FleetPuzzleLine,
): number[][] {
  const runs: number[][] = [];
  let run: number[] = [];
  for (const cellIndex of listFleetPuzzleLineCells(board.size, line)) {
    if (marks[cellIndex] !== "ship") {
      run = [];
      continue;
    }
    if (run.length === 0) {
      runs.push(run);
    }
    run.push(cellIndex);
  }
  return runs;
}

function getMaximumShipLength({ fleet }: FleetPuzzleBoard): number {
  return Math.max(...fleet);
}

/** 両端の決まった船。ほかの船とくっついた船と、長すぎる船は含めない。 */
function listFleetPuzzleCompleteShips(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): (readonly number[])[] {
  const maximumLength = getMaximumShipLength(board);
  const touchingCells = new Set(listTouchingPairs(board, marks).flat());
  return listFleetPuzzleShips(board, readFleetPuzzleImpliedWater(board, marks))
    .filter(
      ({ cellIndices, complete }) =>
        complete &&
        cellIndices.length <= maximumLength &&
        !cellIndices.some((cellIndex) => touchingCells.has(cellIndex)),
    )
    .map(({ cellIndices }) => cellIndices);
}

/** 盤面に軍艦の姿で見えている船。ほかの船とくっついた船と、長すぎる船は含めない。 */
function listFleetPuzzleShownShips(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): number[][] {
  const maximumLength = getMaximumShipLength(board);
  const touchingCells = new Set(listTouchingPairs(board, marks).flat());
  const shipCells = readFleetPuzzleShipCells(board, marks);
  return listFleetPuzzleShipGroups(board.size, shipCells).filter(
    (ship) =>
      ship.length <= maximumLength &&
      isWholeFleetPuzzleShip(
        ship.map((cellIndex) => shipCells[cellIndex]?.shape),
      ) &&
      !ship.some((cellIndex) => touchingCells.has(cellIndex)),
  );
}

function countShipsOfLength(
  ships: readonly (readonly number[])[],
  length: number,
): number {
  return ships.filter((ship) => ship.length === length).length;
}

function countRequiredShips({ fleet }: FleetPuzzleBoard, length: number) {
  return fleet.filter((shipLength) => shipLength === length).length;
}

/** 船の一覧を、長い順に長さごとにまとめて返す。 */
export function countFleetPuzzleFleet(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): FleetPuzzleFleetCount[] {
  const completeShips = listFleetPuzzleCompleteShips(board, marks);
  const shownShips = listFleetPuzzleShownShips(board, marks);
  return [...new Set(board.fleet)].map((length) => ({
    length,
    requiredCount: countRequiredShips(board, length),
    completeCount: countShipsOfLength(completeShips, length),
    shownCount: countShipsOfLength(shownShips, length),
  }));
}

export function findFleetPuzzleRuleViolations(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): FleetPuzzleRuleViolations {
  const lines = listFleetPuzzleLines(board.size);
  const maximumLength = getMaximumShipLength(board);
  const completeShips = listFleetPuzzleCompleteShips(board, marks);

  return {
    touchingPairs: listTouchingPairs(board, marks),
    overfilledLines: lines.filter(
      (line) => getFleetPuzzleClueState(board, marks, line) === "over",
    ),
    overlongRuns: lines
      .flatMap((line) => listLineRuns(board, marks, line))
      .filter((run) => run.length > maximumLength),
    surplusShips: completeShips.filter(
      ({ length }) =>
        countShipsOfLength(completeShips, length) >
        countRequiredShips(board, length),
    ),
  };
}

export function isFleetPuzzleSolved(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
): boolean {
  const settled = fillFleetPuzzleBlanks(marks);
  const everyClueExact = listFleetPuzzleLines(board.size).every(
    (line) => getFleetPuzzleClueState(board, settled, line) === "exact",
  );
  if (!everyClueExact || listTouchingPairs(board, settled).length > 0) {
    return false;
  }

  // 数字が全部合えば船のマスの数は一覧の合計と同じなので、どの長さも足りていれば余る船は無い。
  return countFleetPuzzleFleet(board, settled).every(
    ({ requiredCount, completeCount }) => completeCount === requiredCount,
  );
}

export const _private = { readFleetPuzzleImpliedWater };
