import { findLineConnectBastingAt } from "@/games/line-connect/puzzle/basting";
import {
  findLineConnectTerminalLine,
  getLineConnectCellPosition,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import type { LineConnectThreads } from "@/games/line-connect/puzzle/drawing";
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
  { lines, bastings }: LineConnectThreads,
  cell: number,
): string {
  const terminalLine = findLineConnectTerminalLine(board, cell);
  if (terminalLine !== null) {
    return `丸${terminalLine + 1}`;
  }
  const line = findLineConnectLineAt(board, lines, cell);
  if (line !== null) {
    return `線${line + 1}`;
  }
  return findLineConnectBastingAt(bastings, cell) === null
    ? "空いたマス"
    : "下書きの線";
}

export function getLineConnectCellName(
  board: LineConnectBoard,
  threads: LineConnectThreads,
  cell: number,
  held: boolean,
): string {
  return [
    describeLineConnectCellPosition(board, cell),
    describeContent(board, threads, cell),
    ...(held ? ["選択中"] : []),
  ].join(" ");
}
