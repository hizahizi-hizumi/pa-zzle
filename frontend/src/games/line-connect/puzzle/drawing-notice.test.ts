import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import { findLineConnectDrawingNotice } from "@/games/line-connect/puzzle/drawing-notice";

const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);

const before: LineConnectDrawing = {
  lines: [[0, 1, 2], [4, 5, 6], []],
  stroke: null,
  selection: { line: 0, path: [0, 1, 2] },
};

function withLines(
  lines: LineConnectDrawing["lines"],
  selection: LineConnectDrawing["selection"],
): LineConnectDrawing {
  return { lines, stroke: null, selection };
}

describe("findLineConnectDrawingNotice", () => {
  const cases = [
    [
      "延びた線",
      withLines([[0, 1, 2], [4, 5, 6, 7], []], {
        line: 1,
        path: [4, 5, 6, 7],
      }),
      { change: "extended", line: 1, head: 7 },
    ],
    [
      "縮んだ線",
      withLines([[0, 1], [4, 5, 6], []], { line: 0, path: [0, 1] }),
      { change: "shortened", line: 0, head: 1 },
    ],
    [
      "丸だけになった線",
      withLines([[], [4, 5, 6], []], { line: 0, path: [0] }),
      { change: "shortened", line: 0, head: 0 },
    ],
    [
      "ほかの線を切って延びた線",
      withLines([[0, 1, 2, 6], [4, 5], []], { line: 0, path: [0, 1, 2, 6] }),
      { change: "cut", line: 0, head: 6 },
    ],
    [
      "つながった線",
      withLines([[0, 1, 2, 3], [4, 5, 6], []], null),
      { change: "connected", line: 0, head: 3 },
    ],
    [
      "選んだだけの線",
      withLines(before.lines, { line: 1, path: [4, 5] }),
      null,
    ],
  ] as const;

  test.each(cases)("%sを知らせること", (_, drawing, expected) => {
    const notice = findLineConnectDrawingNotice(board, before, {
      drawing,
      blockedStep: null,
    });

    expect(notice).toEqual(expected);
  });

  test("通れなかったマスと理由を知らせること", () => {
    const notice = findLineConnectDrawingNotice(board, before, {
      drawing: before,
      blockedStep: { cell: 10, reason: "other-terminal" },
    });

    expect(notice).toEqual({
      change: "blocked",
      cell: 10,
      reason: "other-terminal",
    });
  });
});
