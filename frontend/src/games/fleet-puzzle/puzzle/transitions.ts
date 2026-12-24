import {
  type FleetPuzzleBoard,
  type FleetPuzzleLine,
  type FleetPuzzleMark,
  type FleetPuzzleMarks,
  type FleetPuzzlePlacedMark,
  listFleetPuzzleLineCells,
} from "@/games/fleet-puzzle/puzzle/board";
import { getFleetPuzzleClueState } from "@/games/fleet-puzzle/puzzle/rules";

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
  /** 置く物。 */
  mark: FleetPuzzlePlacedMark;
  /** 始めのマスから今の指の位置までのマス。 */
  cellIndices: readonly number[];
  /** 始めのマスから最初に入った隣のマス。始めのマスを出ていなければ `null`。戻っても、折り返しても変えない。 */
  firstNeighborIndex: number | null;
};

export function createFleetPuzzlePress(
  cellIndex: number,
  mark: FleetPuzzlePlacedMark,
): FleetPuzzleStroke {
  return { mark, cellIndices: [cellIndex], firstNeighborIndex: null };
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
 * 始めのマスは、置く物に変える。同じ物を置いてあれば、押しただけなら空白に戻し、なぞればそのまま残す。
 * なぞったときは、置く物を、通った空白へ伸ばす。
 * 始めのマスにも最初に入った隣のマスにも同じ物があり、隣が自分で置いた物なら、置き違えた物を1本で消せるよう、途切れず続く分を空白に戻す。
 */
export function paintFleetPuzzleStroke(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  { mark, cellIndices, firstNeighborIndex }: FleetPuzzleStroke,
): FleetPuzzleMarks {
  const [startIndex] = cellIndices;
  if (startIndex === undefined) {
    return marks;
  }

  const startsOnSameMark = marks[startIndex] === mark;
  if (firstNeighborIndex === null) {
    return setMarks(board, marks, [startIndex], startsOnSameMark ? null : mark);
  }

  const erases =
    startsOnSameMark &&
    marks[firstNeighborIndex] === mark &&
    board.givens[firstNeighborIndex] === null;
  return erases
    ? setMarks(board, marks, listStartingRun(marks, cellIndices), null)
    : setMarks(
        board,
        marks,
        cellIndices.filter(
          (cellIndex) => cellIndex === startIndex || marks[cellIndex] === null,
        ),
        mark,
      );
}

/** 指を離す前に見せる盤面。置く物と同じ物を押しただけなら、そこから伸ばす始めかもしれないので、まだ空白に戻さない。 */
export function previewFleetPuzzleStroke(
  board: FleetPuzzleBoard,
  marks: FleetPuzzleMarks,
  stroke: FleetPuzzleStroke,
): FleetPuzzleMarks {
  const pressesSameMark =
    stroke.firstNeighborIndex === null &&
    stroke.cellIndices.some((cellIndex) => marks[cellIndex] === stroke.mark);
  return pressesSameMark ? marks : paintFleetPuzzleStroke(board, marks, stroke);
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
