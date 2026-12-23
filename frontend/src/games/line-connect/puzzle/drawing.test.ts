import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  cancelLineConnectStroke,
  canLineConnectSelectionReach,
  createLineConnectDrawing,
  endLineConnectStroke,
  findLineConnectHeldHead,
  findLineConnectStrokeGoal,
  getLineConnectShownLines,
  type LineConnectDrawing,
  moveLineConnectSelection,
  releaseLineConnectSelection,
  replaceLineConnectLines,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import {
  createConnectedLineConnectLine,
  type LineConnectLine,
} from "@/games/line-connect/puzzle/state";

// 0  1  2  3
// 4  5  6  7
// 8  9 10 11
// 12 13 14 15
const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);
const none: LineConnectLine = [[], []];

function trace(
  drawing: LineConnectDrawing,
  cells: readonly number[],
): LineConnectDrawing {
  const [pressed, ...rest] = cells;
  let current = beginLineConnectStroke(board, drawing, pressed!).drawing;
  let from = pressed!;
  for (const to of rest) {
    current = traceLineConnectStroke(board, current, {
      from,
      to,
      horizontalFirst: true,
    }).drawing;
    from = to;
  }
  return current;
}

const drawn: LineConnectDrawing = {
  lines: [none, [[4, 5, 6, 7], []], none],
  stroke: null,
  selectedCell: null,
};
const connected: LineConnectDrawing = {
  ...drawn,
  lines: [none, createConnectedLineConnectLine([4, 5, 6, 7, 11, 15, 14]), none],
};

describe("getLineConnectShownLines", () => {
  const crossing = trace(drawn, [10, 6, 2]);

  test("なぞっている線が通った線を、仮に切れた姿で返すこと", () => {
    const shown = getLineConnectShownLines(board, crossing);

    expect(shown).toEqual([none, [[4, 5], []], [[10, 6, 2], []]]);
  });

  test("来た道を握った所まで戻ると、切れる前の線を返すこと", () => {
    const shown = getLineConnectShownLines(
      board,
      trace(drawn, [10, 6, 2, 6, 10]),
    );

    expect(shown).toBe(drawn.lines);
  });

  const splitCases = [
    [
      "線を離れて動く",
      [6, 2],
      [
        [4, 5],
        [14, 15, 11, 7, 6, 2],
      ],
    ],
    [
      "線に沿って1つ目の丸の向きへ動く",
      [6, 5],
      [
        [4, 5],
        [14, 15, 11, 7],
      ],
    ],
    [
      "線に沿って2つ目の丸の向きへ動く",
      [6, 7],
      [
        [4, 5],
        [14, 15, 11, 7],
      ],
    ],
  ] as const;

  test.each(splitCases)(
    "つながった線の途中を握って%sと、両側に分けた線を返すこと",
    (_, cells, expected) => {
      const shown = getLineConnectShownLines(board, trace(connected, cells));

      expect(shown[1]).toEqual(expected);
    },
  );

  test("つながった線の丸を握って動くと、その丸から引いた線だけを返すこと", () => {
    const shown = getLineConnectShownLines(board, trace(connected, [4, 8]));

    expect(shown[1]).toEqual([[4, 8], []]);
  });
});

describe("traceLineConnectStroke", () => {
  test("なぞっている間は、確定した線を変えないこと", () => {
    const { lines } = trace(drawn, [10, 6, 2]);

    expect(lines).toBe(drawn.lines);
  });

  test("相手の丸に入ると、離すのを待たずに確定し、続く動きを受けないこと", () => {
    const traced = trace(createLineConnectDrawing(board), [0, 1, 2, 3, 7]);

    expect(traced).toEqual({
      lines: [createConnectedLineConnectLine([0, 1, 2, 3]), none, none],
      stroke: null,
      selectedCell: null,
    });
  });

  test("反対の丸から引いた線がもう一方の側に触れると、触れた所より先の余りを消してつなぐこと", () => {
    const traced = trace(drawn, [14, 15, 11, 10, 7, 6]);
    const joined = trace(
      { ...drawn, lines: [none, [[4, 5, 9, 8, 12], []], none] },
      [14, 15, 11, 7, 6, 5],
    );

    expect(traced.lines[1]).toEqual(
      createConnectedLineConnectLine([4, 5, 6, 7, 11, 15, 14]),
    );
    expect(joined.lines[1]).toEqual(
      createConnectedLineConnectLine([4, 5, 6, 7, 11, 15, 14]),
    );
  });

  test("つながった線の途中を、ふくらませて同じ線へ戻すと、遠回りした線としてつながること", () => {
    const traced = trace(connected, [6, 2, 1, 5]);

    expect(traced.lines[1]).toEqual(
      createConnectedLineConnectLine([4, 5, 1, 2, 6, 7, 11, 15, 14]),
    );
  });

  test("ほかの丸へ入ろうとすると、線を変えずにそのマスと理由を返すこと", () => {
    const change = traceLineConnectStroke(board, trace(drawn, [6]), {
      from: 6,
      to: 10,
      horizontalFirst: true,
    });

    expect(change.blockedStep).toEqual({ cell: 10, reason: "other-terminal" });
    expect(change.drawing.stroke).toEqual({
      startCell: 6,
      moved: null,
      dragged: true,
    });
  });
});

describe("endLineConnectStroke", () => {
  test("見せていた線を確定し、先端を選ぶこと", () => {
    const ended = endLineConnectStroke(board, trace(drawn, [10, 6, 2]));

    expect(ended).toEqual({
      lines: [none, [[4, 5], []], [[10, 6, 2], []]],
      stroke: null,
      selectedCell: 2,
    });
  });

  test("反対の丸から引いた線を足しても、先に引いた側を残すこと", () => {
    const ended = endLineConnectStroke(board, trace(drawn, [14, 15]));

    expect(ended.lines[1]).toEqual([
      [4, 5, 6, 7],
      [14, 15],
    ]);
  });

  const unmovedCases = [
    ["引きかけの線の途中", drawn, 5],
    ["つながった線の途中", connected, 6],
    ["つながった線の丸", connected, 4],
  ] as const;

  test.each(unmovedCases)(
    "%sを押しただけでは線を変えず、押した所を選ぶこと",
    (_, drawing, cell) => {
      const ended = endLineConnectStroke(board, trace(drawing, [cell]));

      expect(ended).toEqual({ ...drawing, selectedCell: cell });
      expect(ended.lines).toBe(drawing.lines);
    },
  );

  describe("両側の先端が隣り合い、片方を選んでいる場合", () => {
    const adjacentTips: LineConnectDrawing = {
      lines: [
        [
          [0, 1],
          [3, 2],
        ],
        none,
        none,
      ],
      stroke: null,
      selectedCell: 1,
    };

    test("もう一方の先端を押しただけで離すと、つながること", () => {
      const ended = endLineConnectStroke(board, trace(adjacentTips, [2]));

      expect(ended).toEqual({
        lines: [createConnectedLineConnectLine([0, 1, 2, 3]), none, none],
        stroke: null,
        selectedCell: null,
      });
    });

    test("もう一方の先端から引いて戻して離すと、つながずに選び直すこと", () => {
      const ended = endLineConnectStroke(board, trace(adjacentTips, [2, 6, 2]));

      expect(ended).toEqual({ ...adjacentTips, selectedCell: 2 });
    });
  });

  test("元と同じ道筋を引き直したときは、線を変えないこと", () => {
    const ended = endLineConnectStroke(board, trace(drawn, [4, 5, 6, 7]));

    expect(ended.lines).toBe(drawn.lines);
  });
});

describe("cancelLineConnectStroke", () => {
  test("なぞる前の両側の線と選びに戻すこと", () => {
    const selected: LineConnectDrawing = {
      lines: [
        none,
        [
          [4, 5, 6, 7],
          [14, 15],
        ],
        none,
      ],
      stroke: null,
      selectedCell: 7,
    };
    const cancelled = cancelLineConnectStroke(trace(selected, [10, 6, 2]));

    expect(cancelled).toEqual(selected);
  });
});

describe("beginLineConnectStroke", () => {
  const selected: LineConnectDrawing = {
    lines: [
      [
        [0, 1],
        [3, 2],
      ],
      [[4, 5], []],
      none,
    ],
    stroke: null,
    selectedCell: 5,
  };
  const cases = [
    ["選んだ先端の隣の空いたマスへ延ばす", 6, { line: 1, cell: 6 }],
    ["隣でも、ほかの線のマスは選び直す", 1, { line: 0, cell: 1 }],
    ["離れた丸を握り直す", 13, { line: 2, cell: 13 }],
  ] as const;

  test.each(cases)("%sこと", (_, cell, expected) => {
    const { drawing } = beginLineConnectStroke(board, selected, cell);
    const head = findLineConnectHeldHead(board, drawing);

    expect(head).toEqual(expected);
  });

  test("選んだ先端の隣にある、同じ組のもう一方の側からも引き始められること", () => {
    const adjacentTips = { ...selected, selectedCell: 1 };
    const { lines } = endLineConnectStroke(board, trace(adjacentTips, [2, 6]));

    expect(lines[0]).toEqual([
      [0, 1],
      [3, 2, 6],
    ]);
  });

  test("選んだ先端から離れた空いたマスでは、選びを変えずに届かないことを返すこと", () => {
    const change = beginLineConnectStroke(board, selected, 15);

    expect(change).toEqual({
      drawing: selected,
      blockedStep: { cell: 15, reason: "not-adjacent" },
    });
  });

  test("線を選んでいなければ、空いたマスでは何もしないこと", () => {
    const change = beginLineConnectStroke(board, drawn, 15);

    expect(change).toEqual({ drawing: drawn, blockedStep: null });
  });
});

describe("canLineConnectSelectionReach", () => {
  const cases = [
    ["隣の空いたマス", 9, true],
    ["同じ線の隣のマス", 4, false],
    ["離れた空いたマス", 15, false],
  ] as const;

  test.each(cases)("%sへ延びるかを返すこと", (_, cell, expected) => {
    const reachable = canLineConnectSelectionReach(
      board,
      { lines: [none, [[4, 5], []], none], stroke: null, selectedCell: 5 },
      cell,
    );

    expect(reachable).toBe(expected);
  });
});

describe("findLineConnectStrokeGoal", () => {
  const cases = [
    ["線の無い組の丸を握ったとき、相手の丸", trace(drawn, [0]), 3],
    [
      "もう一方の側があるとき、その先端",
      trace(
        {
          ...drawn,
          lines: [
            none,
            [
              [4, 5],
              [14, 15],
            ],
            none,
          ],
        },
        [5, 6],
      ),
      15,
    ],
    ["つながった線の途中を握っただけのとき、無し", trace(connected, [6]), null],
    ["なぞっていないとき、無し", drawn, null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, drawing, expected) => {
    const goal = findLineConnectStrokeGoal(board, drawing);

    expect(goal).toBe(expected);
  });
});

describe("moveLineConnectSelection", () => {
  const selected: LineConnectDrawing = {
    lines: [[[0, 1], []], [[4, 5], []], none],
    stroke: null,
    selectedCell: 1,
  };
  const cases = [
    ["空いたマスへ延ばす", "right", [[[0, 1, 2], []], [[4, 5], []], none]],
    ["来た向きへ縮める", "left", [none, [[4, 5], []], none]],
    ["ほかの線の上を通って切る", "down", [[[0, 1, 5], []], none, none]],
  ] as const;

  test.each(cases)("%sこと", (_, direction, expected) => {
    const { drawing } = moveLineConnectSelection(board, selected, direction);

    expect(drawing.lines).toEqual(expected);
  });

  test("盤面の外へは進めず、その理由を返すこと", () => {
    const change = moveLineConnectSelection(board, selected, "up");

    expect(change).toEqual({
      drawing: selected,
      blockedStep: { cell: null, reason: "outside-board" },
    });
  });

  test("線を選んでいなければ何もしないこと", () => {
    const change = moveLineConnectSelection(board, drawn, "up");

    expect(change).toEqual({ drawing: drawn, blockedStep: null });
  });
});

describe("releaseLineConnectSelection", () => {
  test("線を残したまま選びを外すこと", () => {
    const released = releaseLineConnectSelection({ ...drawn, selectedCell: 7 });

    expect(released).toEqual(drawn);
  });
});

describe("replaceLineConnectLines", () => {
  const selected: LineConnectDrawing = {
    ...drawn,
    lines: [
      none,
      [
        [4, 5],
        [14, 15, 11],
      ],
      none,
    ],
    selectedCell: 11,
  };
  const cases = [
    [
      "同じ側の、短くなった線の先端を選び直す",
      [
        [4, 5],
        [14, 15],
      ],
      15,
    ],
    ["同じ側の線が無くなれば、その丸を選び直す", [[4, 5], []], 14],
    [
      "つながった線は選ばない",
      createConnectedLineConnectLine([4, 5, 6, 7, 11, 15, 14]),
      null,
    ],
  ] as const;

  test.each(cases)("%sこと", (_, line, expected) => {
    const replaced = replaceLineConnectLines(board, selected, [
      none,
      line,
      none,
    ]);

    expect(replaced.selectedCell).toBe(expected);
  });
});
