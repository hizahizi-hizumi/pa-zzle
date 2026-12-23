import {
  areLineConnectCellsAdjacent,
  countLineConnectCells,
  findLineConnectTerminalLine,
  type LineConnectBoard,
  listLineConnectCells,
} from "@/games/line-connect/puzzle/board";
import {
  isLineConnectPathConnected,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";

function isValidConnection(
  board: LineConnectBoard,
  line: number,
  path: readonly number[],
): boolean {
  return (
    board.pairs[line]!.includes(path[0] ?? -1) &&
    isLineConnectPathConnected(board, line, path) &&
    path.every(function followsRules(cell, index) {
      const previous = path[index - 1];
      const terminalLine = findLineConnectTerminalLine(board, cell);
      return (
        (previous === undefined ||
          areLineConnectCellsAdjacent(board, previous, cell)) &&
        (terminalLine === null || terminalLine === line)
      );
    })
  );
}

/**
 * 線を引いた入力処理を信頼せず、決まりだけで確かめる。
 * 決まりを全部満たしたかで決めるので、答えの線との一致は見ない。
 */
export function isLineConnectSolved(
  board: LineConnectBoard,
  lines: LineConnectLines,
): boolean {
  const cells = lines.flat();
  return (
    lines.length === board.pairs.length &&
    cells.length === countLineConnectCells(board) &&
    new Set(cells).size === cells.length &&
    lines.every((path, line) => isValidConnection(board, line, path))
  );
}

/** 全部の組をつないだのに、どの線も通っていないマス。つないでいない組があるうちは空を返す。 */
export function listLineConnectLeftoverCells(
  board: LineConnectBoard,
  lines: LineConnectLines,
): number[] {
  if (
    !lines.every((path, line) => isLineConnectPathConnected(board, line, path))
  ) {
    return [];
  }
  const covered = new Set(lines.flat());
  return listLineConnectCells(board).filter((cell) => !covered.has(cell));
}
