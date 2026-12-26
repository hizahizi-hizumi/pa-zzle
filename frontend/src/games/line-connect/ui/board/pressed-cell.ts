import { type BoardPoint, findBoardCellAt } from "@/games/board-finger-trace";
import { findLineConnectBastingAt } from "@/games/line-connect/puzzle/basting";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  canLineConnectSelectionReach,
  type LineConnectDrawing,
} from "@/games/line-connect/puzzle/drawing";
import { findLineConnectLineAt } from "@/games/line-connect/puzzle/transitions";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";

const TERMINAL_GRIP_RADIUS = 0.6;

function findNearestTerminal(
  board: LineConnectBoard,
  point: BoardPoint,
): number | null {
  const [nearest] = board.pairs
    .flat()
    .map(function measureDistance(cell) {
      const { x, y } = getLineConnectCellCenter(board, cell);
      return { cell, distance: Math.hypot(x - point.x, y - point.y) };
    })
    .filter(({ distance }) => distance <= TERMINAL_GRIP_RADIUS)
    .sort((left, right) => left.distance - right.distance);
  return nearest?.cell ?? null;
}

/** 押した所から、握るマスを決める。丸のすぐ外の空いたマスでは、下書きの線を引き始めず、丸を握る。 */
export function findLineConnectPressedCell(
  board: LineConnectBoard,
  drawing: LineConnectDrawing,
  point: BoardPoint,
): number | null {
  const cell = findBoardCellAt(board, point);
  if (
    cell === null ||
    findLineConnectLineAt(board, drawing.lines, cell) !== null ||
    findLineConnectBastingAt(drawing.bastings, cell) !== null ||
    canLineConnectSelectionReach(board, drawing, cell)
  ) {
    return cell;
  }
  return findNearestTerminal(board, point) ?? cell;
}

function findShiftIntoCell(value: number, center: number): number {
  return Math.min(Math.max(value, center - 0.5), center + 0.5) - value;
}

/**
 * 握ったマスの外を押したときに、指の位置へ足すずれ。
 * 足さないと、指が隣のマスにいるので、わずかな動きで線が1マス進む。
 */
export function getLineConnectGripShift(
  board: LineConnectBoard,
  cell: number,
  point: BoardPoint,
): BoardPoint {
  const center = getLineConnectCellCenter(board, cell);
  return {
    x: findShiftIntoCell(point.x, center.x),
    y: findShiftIntoCell(point.y, center.y),
  };
}

export const _private = { TERMINAL_GRIP_RADIUS };
