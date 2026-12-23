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

/**
 * 始めのマスを押したときと同じく1つ進め、通ったほかのマスも同じ状態にする。1マスだけなら、押すのと同じになる。
 * 置いてある船と海を壊さないよう、ほかのマスは、塗るときは空白だけ、消すときは海だけを変える。
 * 見えているマスから始めたなぞりは、進める状態が無いので何も変えない。
 */
export function paintFleetPuzzleStroke(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
): FleetPuzzleMarks {
  const [startIndex, ...passedIndices] = cellIndices;
  if (startIndex === undefined || board.givens[startIndex] !== null) {
    return marks;
  }

  const nextMark = getNextFleetPuzzleMark(marks[startIndex] ?? null);
  const replacedMark = nextMark === null ? "water" : null;
  return setMarks(
    board,
    marks,
    [
      startIndex,
      ...passedIndices.filter((cellIndex) => marks[cellIndex] === replacedMark),
    ],
    nextMark,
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
