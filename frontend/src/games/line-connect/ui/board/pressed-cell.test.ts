import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import {
  _private,
  findLineConnectPressedCell,
} from "@/games/line-connect/ui/board/pressed-cell";

const { TERMINAL_GRIP_RADIUS } = _private;

// 0  1  2  3
// 4  5  6  7
// 8  9 10 11
// 12 13 14 15
const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);
const nearTerminal = { x: 2.5, y: 2.5 - TERMINAL_GRIP_RADIUS + 0.01 };

describe("findLineConnectPressedCell", () => {
  const drawing: LineConnectDrawing = {
    lines: [
      [[], []],
      [[4, 5], []],
      [[], []],
    ],
    stroke: null,
    selectedCell: null,
  };
  const selected: LineConnectDrawing = { ...drawing, selectedCell: 5 };
  const cases = [
    ["丸のマス", drawing, { x: 0.1, y: 0.1 }, 0],
    ["丸に近い空いたマスから、その丸", drawing, nearTerminal, 10],
    ["丸から離れた空いたマス", drawing, { x: 2.5, y: 1.2 }, 6],
    ["選んだ線が延びるマス", selected, nearTerminal, 6],
    ["線のマス", drawing, { x: 1.05, y: 1.5 }, 5],
    ["盤面の外", drawing, { x: 4.1, y: 1 }, null],
  ] as const;

  test.each(cases)("%sを握ること", (_, current, point, expected) => {
    const cell = findLineConnectPressedCell(board, current, point);

    expect(cell).toBe(expected);
  });
});
