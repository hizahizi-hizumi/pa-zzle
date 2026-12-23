import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import {
  _private,
  findLineConnectPressedCell,
  listLineConnectFingerSteps,
} from "@/games/line-connect/ui/board/finger-trace";

const { CELL_SWITCH_INSET, GOAL_ENTRY_REACH, TERMINAL_GRIP_RADIUS } = _private;

// 0  1  2  3
// 4  5  6  7
// 8  9 10 11
// 12 13 14 15
const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);

describe("findLineConnectPressedCell", () => {
  const drawing: LineConnectDrawing = {
    lines: [[], [4, 5], []],
    stroke: null,
    selection: null,
  };
  const selected: LineConnectDrawing = {
    ...drawing,
    selection: { line: 1, path: [4, 5] },
  };
  const nearTerminal = { x: 2.5, y: 2.5 - TERMINAL_GRIP_RADIUS + 0.01 };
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

describe("listLineConnectFingerSteps", () => {
  const from = { x: 1.5, y: 1.5 };
  const cases = [
    ["不感帯の手前", { x: 2 + CELL_SWITCH_INSET - 0.01, y: 1.5 }, 5, null, []],
    ["不感帯の先", { x: 2 + CELL_SWITCH_INSET + 0.01, y: 1.5 }, 5, null, [6]],
    ["一度に2マス先", { x: 3.5, y: 1.5 }, 5, null, [6, 7]],
    ["盤面の外", { x: 1.5, y: -3 }, 5, null, [1]],
    ["相手の丸の手前", { x: 2 - GOAL_ENTRY_REACH + 0.01, y: 1.5 }, 5, 6, [6]],
  ] as const;

  test.each(cases)(
    "%sまで動かした指が移ったマスを返すこと",
    (_, to, current, goal, expected) => {
      const { steps } = listLineConnectFingerSteps(
        board,
        from,
        to,
        current,
        goal,
      );

      expect(steps.map((step) => step.to)).toEqual(expected);
    },
  );

  test("斜めに動いた指の、横と縦の長い方を先にすること", () => {
    const { steps } = listLineConnectFingerSteps(
      board,
      from,
      { x: 1.6, y: 2.5 },
      5,
      null,
    );

    expect(steps).toEqual([{ from: 5, to: 9, horizontalFirst: false }]);
  });
});
