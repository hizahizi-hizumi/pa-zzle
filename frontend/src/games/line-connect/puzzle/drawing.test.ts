import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  cancelLineConnectStroke,
  createLineConnectDrawing,
  endLineConnectStroke,
  getLineConnectShownLines,
  type LineConnectDrawing,
  moveLineConnectSelection,
  releaseLineConnectSelection,
  replaceLineConnectLines,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";

// 0  1  2  3
// 4  5  6  7
// 8  9 10 11
// 12 13 14 15
const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);

function trace(
  drawing: LineConnectDrawing,
  cells: readonly number[],
): LineConnectDrawing {
  const [pressed, ...rest] = cells;
  let current = beginLineConnectStroke(board, drawing, pressed!);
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
  lines: [[], [4, 5, 6, 7], []],
  stroke: null,
  selection: null,
};

describe("なぞっている間", () => {
  const crossing = trace(drawn, [10, 6, 2]);

  test("通った線を、仮に切れた姿で見せること", () => {
    const shown = getLineConnectShownLines(board, crossing);

    expect(shown).toEqual([[], [4, 5], [10, 6, 2]]);
  });

  test("確定した線は変えないこと", () => {
    const { lines } = crossing;

    expect(lines).toBe(drawn.lines);
  });

  test("来た道を戻ると、切れた線も元に戻って見えること", () => {
    const back = traceLineConnectStroke(
      board,
      traceLineConnectStroke(board, crossing, {
        from: 2,
        to: 6,
        horizontalFirst: true,
      }).drawing,
      { from: 6, to: 10, horizontalFirst: true },
    ).drawing;

    expect(getLineConnectShownLines(board, back)).toBe(drawn.lines);
  });
});

describe("endLineConnectStroke", () => {
  test("見せていた線を確定し、先端を選ぶこと", () => {
    const ended = endLineConnectStroke(board, trace(drawn, [10, 6, 2]));

    expect(ended).toEqual({
      lines: [[], [4, 5], [10, 6, 2]],
      stroke: null,
      selection: { line: 2, path: [10, 6, 2] },
    });
  });

  test("線の途中を押しただけでは切らず、押した所を選ぶこと", () => {
    const ended = endLineConnectStroke(board, trace(drawn, [5]));

    expect(ended.lines).toBe(drawn.lines);
    expect(ended.selection).toEqual({ line: 1, path: [4, 5] });
  });

  test("元と同じ道筋を引き直したときは、線を変えないこと", () => {
    const ended = endLineConnectStroke(board, trace(drawn, [4, 5, 6, 7]));

    expect(ended.lines).toBe(drawn.lines);
  });
});

describe("cancelLineConnectStroke", () => {
  test("なぞる前の線と選びに戻すこと", () => {
    const selected = {
      ...drawn,
      selection: { line: 1, path: [4, 5, 6, 7] },
    };
    const cancelled = cancelLineConnectStroke(trace(selected, [10, 6, 2]));

    expect(cancelled).toEqual(selected);
  });
});

describe("traceLineConnectStroke", () => {
  test("相手の丸に入ると、離すのを待たずに確定し、続く動きを受けないこと", () => {
    const traced = trace(createLineConnectDrawing(board), [0, 1, 2, 3, 7]);

    expect(traced).toEqual({
      lines: [[0, 1, 2, 3], [], []],
      stroke: null,
      selection: null,
    });
  });

  test("ほかの丸へ入ろうとすると、線を変えずにそのマスと理由を返すこと", () => {
    const change = traceLineConnectStroke(
      board,
      beginLineConnectStroke(board, drawn, 6),
      { from: 6, to: 10, horizontalFirst: true },
    );

    expect(change.blockedStep).toEqual({ cell: 10, reason: "other-terminal" });
    expect(change.drawing.stroke?.path).toEqual([4, 5, 6]);
  });
});

describe("beginLineConnectStroke", () => {
  const selected: LineConnectDrawing = {
    lines: [[0, 1], [4, 5], []],
    stroke: null,
    selection: { line: 0, path: [0, 1] },
  };

  const cases = [
    ["選んだ先端の隣の空いたマスへ延ばす", 2, { line: 0, path: [0, 1, 2] }],
    ["隣でも、ほかの線のマスは選び直す", 5, { line: 1, path: [4, 5] }],
    ["離れた丸を握り直す", 10, { line: 2, path: [10] }],
  ] as const;

  test.each(cases)("%sこと", (_, cell, expected) => {
    const begun = beginLineConnectStroke(board, selected, cell);

    expect(begun.stroke).toMatchObject(expected);
  });

  test("何も握れないマスでは、選びを変えないこと", () => {
    const begun = beginLineConnectStroke(board, selected, 15);

    expect(begun).toBe(selected);
  });

  test("選んだ先端の隣にある相手の丸を押すと、つながること", () => {
    const nearGoal: LineConnectDrawing = {
      lines: [[0, 1, 2], [], []],
      stroke: null,
      selection: { line: 0, path: [0, 1, 2] },
    };
    const begun = beginLineConnectStroke(board, nearGoal, 3);

    expect(begun).toEqual({
      lines: [[0, 1, 2, 3], [], []],
      stroke: null,
      selection: null,
    });
  });
});

describe("moveLineConnectSelection", () => {
  const selected: LineConnectDrawing = {
    lines: [[0, 1], [4, 5], []],
    stroke: null,
    selection: { line: 0, path: [0, 1] },
  };
  const cases = [
    ["空いたマスへ延ばす", "right", [[0, 1, 2], [4, 5], []]],
    ["来た向きへ縮める", "left", [[], [4, 5], []]],
    ["ほかの線の上を通って切る", "down", [[0, 1, 5], [], []]],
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
    const released = releaseLineConnectSelection({
      ...drawn,
      selection: { line: 1, path: [4, 5, 6, 7] },
    });

    expect(released).toEqual(drawn);
  });
});

describe("replaceLineConnectLines", () => {
  const selection = { line: 1, path: [4, 5, 6, 7] };
  const cases = [
    ["短くなった線の先端を選び直す", [4, 5], { line: 1, path: [4, 5] }],
    ["無くなった線の丸を選び直す", [], { line: 1, path: [4] }],
    ["つながった線は選ばない", [4, 5, 6, 7, 11, 15, 14], null],
  ] as const;

  test.each(cases)("%sこと", (_, path, expected) => {
    const replaced = replaceLineConnectLines(board, { ...drawn, selection }, [
      [],
      path,
      [],
    ]);

    expect(replaced.selection).toEqual(expected);
  });
});
