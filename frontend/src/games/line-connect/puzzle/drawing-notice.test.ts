import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  endLineConnectStroke,
  type LineConnectDrawing,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import { findLineConnectDrawingNotice } from "@/games/line-connect/puzzle/drawing-notice";
import {
  createConnectedLineConnectLine,
  type LineConnectLine,
} from "@/games/line-connect/puzzle/state";

const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);
const none: LineConnectLine = [[], []];

const before: LineConnectDrawing = {
  lines: [[[0, 1, 2], []], [[4, 5, 6], []], none],
  bastings: [],
  stroke: null,
  selectedCell: 2,
};

describe("findLineConnectDrawingNotice", () => {
  const cases = [
    [
      "延びた線",
      [[[0, 1, 2], []], [[4, 5, 6, 7], []], none],
      7,
      { change: "extended", line: 1, head: 7 },
    ],
    [
      "反対の丸から足した線",
      [
        [[0, 1, 2], []],
        [
          [4, 5, 6],
          [14, 15],
        ],
        none,
      ],
      15,
      { change: "extended", line: 1, head: 15 },
    ],
    [
      "縮んだ線",
      [[[0, 1], []], [[4, 5, 6], []], none],
      1,
      { change: "shortened", line: 0, head: 1 },
    ],
    [
      "丸だけになった線",
      [none, [[4, 5, 6], []], none],
      0,
      { change: "shortened", line: 0, head: 0 },
    ],
    [
      "ほかの線を切って延びた線",
      [[[0, 1, 2, 6], []], [[4, 5], []], none],
      6,
      { change: "cut", cuts: [], line: 0, head: 6 },
    ],
    [
      "つながった線",
      [createConnectedLineConnectLine([0, 1, 2, 3]), [[4, 5, 6], []], none],
      null,
      { change: "connected", line: 0, from: 2 },
    ],
    ["選んだだけの線", before.lines, 5, null],
  ] as const;

  test.each(cases)("%sを知らせること", (_, lines, selectedCell, expected) => {
    const notice = findLineConnectDrawingNotice(board, before, {
      drawing: { lines, bastings: [], stroke: null, selectedCell },
      blockedStep: null,
    });

    expect(notice).toEqual(expected);
  });

  const basted: LineConnectDrawing = {
    ...before,
    bastings: [[8, 9]],
    selectedCell: 9,
  };
  const bastingCases = [
    ["延びた下書きの線", [[8, 9, 13]], 13, { change: "basted", head: 13 }],
    ["外れた下書きの線", [], null, { change: "unbasted", head: null }],
    ["選んだだけの下書きの線", basted.bastings, 8, null],
  ] as const;

  test.each(bastingCases)(
    "%sを知らせること",
    (_, bastings, selectedCell, expected) => {
      const notice = findLineConnectDrawingNotice(board, basted, {
        drawing: { ...basted, bastings, selectedCell },
        blockedStep: null,
      });

      expect(notice).toEqual(expected);
    },
  );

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

  describe("なぞっている場合", () => {
    const crossing = traceLineConnectStroke(
      board,
      beginLineConnectStroke(before, 2),
      { from: 2, to: 6, horizontalFirst: false },
    );
    const crossingFurther = traceLineConnectStroke(board, crossing.drawing, {
      from: 6,
      to: 5,
      horizontalFirst: true,
    });
    const besideLine = beginLineConnectStroke(
      { ...before, lines: [[[0, 1], []], before.lines[1]!, none] },
      1,
    );
    const crossingThrough = traceLineConnectStroke(
      board,
      traceLineConnectStroke(board, besideLine, {
        from: 1,
        to: 5,
        horizontalFirst: false,
      }).drawing,
      { from: 5, to: 9, horizontalFirst: false },
    );
    const besideConnected = beginLineConnectStroke(
      {
        ...before,
        lines: [
          createConnectedLineConnectLine([0, 1, 2, 3]),
          [[4, 5], []],
          none,
        ],
      },
      5,
    );
    const crossingConnected = traceLineConnectStroke(board, besideConnected, {
      from: 5,
      to: 1,
      horizontalFirst: false,
    });
    const besideBasting = beginLineConnectStroke(
      { ...before, lines: [none, none, none], bastings: [[1, 5, 9]] },
      0,
    );
    const onBasting = traceLineConnectStroke(board, besideBasting, {
      from: 0,
      to: 1,
      horizontalFirst: true,
    });
    const besideTip = beginLineConnectStroke(
      {
        ...before,
        lines: [
          [
            [0, 1],
            [3, 2],
          ],
          none,
          none,
        ],
      },
      1,
    );
    const onTip = traceLineConnectStroke(board, besideTip, {
      from: 1,
      to: 2,
      horizontalFirst: true,
    });
    const strokeCases = [
      [
        "ほかの線を通ったら、切ったこと",
        before,
        crossing,
        { change: "cut", cuts: [], line: 0, head: 6 },
      ],
      [
        "同じ線をさらに通ったら、延びたことだけ",
        crossing.drawing,
        crossingFurther,
        { change: "extended", line: 0, head: 5 },
      ],
      [
        "下書きの線の端に触れたら、つながった線の反対の端",
        besideBasting,
        onBasting,
        { change: "extended", line: 0, head: 9 },
      ],
      [
        "ほかの線を1度に通り抜けたら、抜けた先でも、切ったこと",
        besideLine,
        crossingThrough,
        { change: "cut", cuts: [], line: 0, head: 9 },
      ],
      [
        "つながった線を丸の隣で横切ったら、切れる前の道筋と、丸を除いた切れたマス",
        besideConnected,
        crossingConnected,
        {
          change: "cut",
          cuts: [{ line: 0, route: [0, 1, 2, 3], brokenCells: [1] }],
          line: 1,
          head: 1,
        },
      ],
      [
        "同じ組の線に触れたら、つながった姿を見せ始めた所",
        besideTip,
        onTip,
        { change: "extended", line: 0, head: 3, previewedFrom: 2 },
      ],
      [
        "同じ組の線に触れて離したら、見せていた姿でつながったこと",
        onTip.drawing,
        endLineConnectStroke(board, onTip.drawing),
        { change: "connected", line: 0, from: 2, previewed: true },
      ],
    ] as const;

    test.each(strokeCases)(
      "%sを知らせること",
      (_, previous, change, expected) => {
        const notice = findLineConnectDrawingNotice(board, previous, change);

        expect(notice).toEqual(expected);
      },
    );
  });

  test("延びた後に進めなくなったら、延びたことを知らせること", () => {
    const notice = findLineConnectDrawingNotice(board, before, {
      drawing: {
        lines: [[[0, 1, 2], []], [[4, 5, 6, 7], []], none],
        bastings: [],
        stroke: null,
        selectedCell: 7,
      },
      blockedStep: { cell: 3, reason: "other-terminal" },
    });

    expect(notice?.change).toBe("extended");
  });
});
