import {
  countCells,
  hasCell,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  createLightsOffReadingBoard,
  findLightsOffSolution,
  listEquivalentSolutions,
} from "@/games/lights-off/problem/generation/reading-board";
import {
  type LightsOffBoard,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";

/**
 * 明かりを全部消す押し方のうち、押すマスがいちばん少ないものを全部返す。消せない明かりでは空。
 *
 * 押し方の重ね合わせは2を法とする連立一次方程式なので、掃き出し法で1つの押し方と、
 * 押しても明かりが変わらない組を求め、その組を重ねてできる押し方を全部比べる。
 */
export function listLightsOffMinimumSolutions(
  board: LightsOffBoard,
  lights: LightsOffCellFlags,
): LightsOffCellFlags[] {
  const readingBoard = createLightsOffReadingBoard(board);
  const solution = findLightsOffSolution(
    readingBoard,
    toCellSet(listFlaggedLightsOffCells(lights)),
  );
  if (solution === null) {
    return [];
  }
  const solutions = listEquivalentSolutions(readingBoard, solution);
  const minimumPressCount = Math.min(...solutions.map(countCells));
  return solutions
    .filter((presses) => countCells(presses) === minimumPressCount)
    .map((presses) =>
      Array.from({ length: readingBoard.cellCount }, (_, cellIndex) =>
        hasCell(presses, cellIndex),
      ),
    );
}
