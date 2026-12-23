import {
  type FleetPuzzleBoard,
  type FleetPuzzleLine,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  listFleetPuzzleLineCells,
} from "@/games/fleet-puzzle/puzzle/board";
import { getFleetPuzzleClueState } from "@/games/fleet-puzzle/puzzle/rules";

const cycleOrder = [
  null,
  "ship",
  "water",
] as const satisfies readonly FleetPuzzleMark[];

export function getNextFleetPuzzleMark(mark: FleetPuzzleMark): FleetPuzzleMark {
  return cycleOrder[(cycleOrder.indexOf(mark) + 1) % cycleOrder.length] ?? null;
}

function setMarks(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
  mark: FleetPuzzleMark,
): FleetPuzzleMarks {
  const targets = new Set(
    cellIndices.filter(
      (cellIndex) =>
        board.givens[cellIndex] === null && marks[cellIndex] !== mark,
    ),
  );
  return targets.size === 0
    ? marks
    : marks.map((current, cellIndex) =>
        targets.has(cellIndex) ? mark : current,
      );
}

/** 見えているマスは変わらないので、そこから始めたなぞりは同じ状態を先へ伸ばす。 */
function getStrokeMark(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  startIndex: number,
): FleetPuzzleMark {
  const startMark = marks[startIndex] ?? null;
  return board.givens[startIndex] === null
    ? getNextFleetPuzzleMark(startMark)
    : startMark;
}

/**
 * 始めのマスを押したときと同じく1つ進め、通ったほかのマスも同じ状態にする。1マスだけなら、押すのと同じになる。
 * 置いてある船と海を壊さないよう、ほかのマスは、塗るときは空白だけ、消すときは海だけを変える。
 * 置き違えた船を1本で消せるよう、置いた船から始めたときだけは、始めのマスから途切れずに続く船も海にする。
 */
export function paintFleetPuzzleStroke(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
): FleetPuzzleMarks {
  const [startIndex, ...passedIndices] = cellIndices;
  if (startIndex === undefined) {
    return marks;
  }

  const strokeMark = getStrokeMark(board, marks, startIndex);
  const replacedMark = strokeMark === null ? "water" : null;
  const shipEnd = cellIndices.findIndex(
    (cellIndex) => marks[cellIndex] !== "ship",
  );
  const startingShip = cellIndices.slice(
    0,
    shipEnd === -1 ? cellIndices.length : shipEnd,
  );
  return setMarks(
    board,
    marks,
    [
      startIndex,
      ...startingShip,
      ...passedIndices.filter((cellIndex) => marks[cellIndex] === replacedMark),
    ],
    strokeMark,
  );
}

/** 船の数が数字と合っている行・列だけ、残りの空白を海にする。 */
export function fillFleetPuzzleLineWater(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  line: FleetPuzzleLine,
): FleetPuzzleMarks {
  if (getFleetPuzzleClueState(board, marks, line) !== "exact") {
    return marks;
  }
  return setMarks(
    board,
    marks,
    listFleetPuzzleLineCells(board.size, line).filter(
      (cellIndex) => marks[cellIndex] === null,
    ),
    "water",
  );
}
