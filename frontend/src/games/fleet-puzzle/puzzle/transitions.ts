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

/** 1マスを押すか、マスをまっすぐ続けて通る1回の操作。 */
export type FleetPuzzleStroke = {
  /** 始めのマスから今の指の位置までのマス。 */
  cellIndices: readonly number[];
  /** 始めのマスから最初に入った隣のマス。始めのマスを出ていなければ `null`。戻っても、折り返しても変えない。 */
  firstNeighborIndex: number | null;
};

export function createFleetPuzzlePress(cellIndex: number): FleetPuzzleStroke {
  return { cellIndices: [cellIndex], firstNeighborIndex: null };
}

/** 始めのマスと同じものが途切れずに続くところまで。 */
function listStartingRun(
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
): readonly number[] {
  const startMark = marks[cellIndices[0] ?? 0];
  const end = cellIndices.findIndex(
    (cellIndex) => marks[cellIndex] !== startMark,
  );
  return end === -1 ? cellIndices : cellIndices.slice(0, end);
}

/**
 * 始めのマスを出ていなければ、そのマスを1つ進める。
 * 出ていれば、始めのマスと同じもの（空白からは船）を、通った空白へ伸ばす。
 * 最初に入った隣のマスも自分で置いた同じものなら、置き違えたものを1本で消せるよう、途切れず続く分を空白に戻す。
 */
export function paintFleetPuzzleStroke(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  { cellIndices, firstNeighborIndex }: FleetPuzzleStroke,
): FleetPuzzleMarks {
  const [startIndex] = cellIndices;
  if (startIndex === undefined) {
    return marks;
  }

  const startMark = marks[startIndex] ?? null;
  if (firstNeighborIndex === null) {
    return setMarks(
      board,
      marks,
      [startIndex],
      getNextFleetPuzzleMark(startMark),
    );
  }

  const erases =
    startMark !== null &&
    marks[firstNeighborIndex] === startMark &&
    board.givens[firstNeighborIndex] === null;
  return erases
    ? setMarks(board, marks, listStartingRun(marks, cellIndices), null)
    : setMarks(
        board,
        marks,
        cellIndices.filter((cellIndex) => marks[cellIndex] === null),
        startMark ?? "ship",
      );
}

/** 指を離す前に見せる盤面。置いてある船か海を押しただけなら、そこから伸ばす始めかもしれないので、まだ進めない。 */
export function previewFleetPuzzleStroke(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  stroke: FleetPuzzleStroke,
): FleetPuzzleMarks {
  const pressesMark =
    stroke.firstNeighborIndex === null &&
    stroke.cellIndices.some((cellIndex) => marks[cellIndex] !== null);
  return pressesMark ? marks : paintFleetPuzzleStroke(board, marks, stroke);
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
