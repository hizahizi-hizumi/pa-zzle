import {
  findLineConnectTerminalLine,
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectLines } from "@/games/line-connect/puzzle/state";
import { findLineConnectLineAt } from "@/games/line-connect/puzzle/transitions";

export function describeLineConnectCellPosition(
  board: LineConnectBoard,
  cell: number,
): string {
  const { row, column } = getLineConnectCellPosition(board, cell);
  return `${row + 1}行${column + 1}列`;
}

function describeContent(
  board: LineConnectBoard,
  lines: LineConnectLines,
  cell: number,
): string {
  const terminalLine = findLineConnectTerminalLine(board, cell);
  if (terminalLine !== null) {
    return `丸${terminalLine + 1}`;
  }
  const line = findLineConnectLineAt(board, lines, cell);
  return line === null ? "空き" : `線${line + 1}`;
}

export function getLineConnectCellName(
  board: LineConnectBoard,
  lines: LineConnectLines,
  cell: number,
  held: boolean,
): string {
  return [
    describeLineConnectCellPosition(board, cell),
    describeContent(board, lines, cell),
    ...(held ? ["選択中"] : []),
  ].join(" ");
}
