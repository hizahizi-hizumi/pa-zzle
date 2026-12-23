import {
  areLineConnectCellsAdjacent,
  findLineConnectTerminalLine,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  createInitialLineConnectLines,
  isLineConnectPathConnected,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import {
  drawLineConnectGrip,
  gripLineConnectCell,
  stepLineConnectGrip,
  traceLineConnectGrip,
} from "@/games/line-connect/puzzle/transitions";
import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";

// 0  1  2  3
// 4  5  6  7
// 8  9 10 11
// 12 13 14 15
const board = parseLineConnectBoard(["A..A", "B...", "..C.", ".CB."]);

describe("gripLineConnectCell", () => {
  const lines: LineConnectLines = [
    [0, 1, 2, 3],
    [4, 5, 6],
    [10, 9, 8, 12, 13],
  ];
  const cases = [
    ["線の始まりの丸", 4, { line: 1, path: [4] }],
    ["線の相手の丸", 14, { line: 1, path: [14] }],
    ["引きかけの線の先端", 6, { line: 1, path: [4, 5, 6] }],
    ["引きかけの線の途中", 5, { line: 1, path: [4, 5] }],
    ["つないだ線の、始まりに近い所", 9, { line: 2, path: [13, 12, 8, 9] }],
    ["つないだ線の、終わりに近い所", 12, { line: 2, path: [10, 9, 8, 12] }],
    ["空いたマス", 7, null],
  ] as const;

  test.each(cases)("%sを握った道筋を返すこと", (_, cell, expected) => {
    const grip = gripLineConnectCell(board, lines, cell);

    expect(grip).toEqual(expected);
  });
});

describe("stepLineConnectGrip", () => {
  const grip = { line: 1, path: [4, 5, 9] };
  const cases = [
    ["空いた隣のマス", grip, 8, { kind: "extended", path: [4, 5, 9, 8] }],
    ["直前のマス", grip, 5, { kind: "retracted", path: [4, 5] }],
    ["離れたマス", grip, 7, { kind: "rejected", reason: "not-adjacent" }],
    ["ほかの組の丸", grip, 10, { kind: "rejected", reason: "other-terminal" }],
    [
      "自分の線の、直前でないマス",
      { line: 1, path: [4, 5, 9, 8] },
      4,
      { kind: "rejected", reason: "own-line" },
    ],
    [
      "相手の丸",
      { line: 1, path: [4, 5, 6, 7, 11, 15] },
      14,
      { kind: "connected", path: [4, 5, 6, 7, 11, 15, 14] },
    ],
  ] as const;

  test.each(cases)("%sへ進む結果を返すこと", (_, from, cell, expected) => {
    const step = stepLineConnectGrip(board, from, cell);

    expect(step).toEqual(expected);
  });
});

describe("traceLineConnectGrip", () => {
  const cases = [
    [
      "斜めに移ると、横を先に通って進む",
      { line: 1, path: [4, 5] },
      { from: 5, to: 2, horizontalFirst: true },
      { kind: "extended", path: [4, 5, 6, 2] },
    ],
    [
      "斜めに移ると、縦を先に通って進む",
      { line: 1, path: [4, 5] },
      { from: 5, to: 2, horizontalFirst: false },
      { kind: "extended", path: [4, 5, 1, 2] },
    ],
    [
      "先に通る角がほかの丸なら、もう一方の角を通る",
      { line: 0, path: [0, 1, 5] },
      { from: 5, to: 8, horizontalFirst: true },
      { kind: "extended", path: [0, 1, 5, 9, 8] },
    ],
    [
      "どちらの角もほかの丸なら、進まない",
      { line: 1, path: [4, 5, 9] },
      { from: 9, to: 14, horizontalFirst: true },
      { kind: "unchanged" },
    ],
    [
      "2マス前へ斜めに戻ると、角ごと縮む",
      { line: 1, path: [4, 5, 6, 2] },
      { from: 2, to: 5, horizontalFirst: true },
      { kind: "retracted", path: [4, 5] },
    ],
    [
      "自分の線に触れても巻き戻さない",
      { line: 1, path: [4, 5, 9, 8] },
      { from: 8, to: 4, horizontalFirst: false },
      { kind: "unchanged" },
    ],
    [
      "先端からほかの丸へ入ると、通れないことを返す",
      { line: 1, path: [4, 5, 6] },
      { from: 6, to: 10, horizontalFirst: false },
      { kind: "rejected", reason: "other-terminal" },
    ],
    [
      "指が先端を離れている間は、ほかの丸へ入っても何もしない",
      { line: 1, path: [4, 5, 6] },
      { from: 11, to: 10, horizontalFirst: true },
      { kind: "unchanged" },
    ],
    [
      "離れていた指が先端の隣へ戻ると、そこへ進む",
      { line: 1, path: [4, 5, 6] },
      { from: 11, to: 7, horizontalFirst: false },
      { kind: "extended", path: [4, 5, 6, 7] },
    ],
  ] as const;

  test.each(cases)("%sこと", (_, grip, step, expected) => {
    const trace = traceLineConnectGrip(board, grip, step);

    expect(trace).toEqual(expected);
  });
});

describe("drawLineConnectGrip", () => {
  const connected: LineConnectLines = [[], [4, 5, 6, 7, 11, 15, 14], []];
  const drawing: LineConnectLines = [[], [4, 5, 6, 7], []];

  const cases = [
    [
      "引きかけの線を通ると、始まりの丸の側だけを残す",
      drawing,
      { line: 0, path: [0, 1, 5] },
      [[0, 1, 5], [], []],
    ],
    [
      "丸から離れた所を通ると、手前までを残す",
      drawing,
      { line: 0, path: [0, 1, 2, 6] },
      [[0, 1, 2, 6], [4, 5], []],
    ],
    [
      "つないだ線の始まりの近くを通ると、相手の丸の側を残す",
      connected,
      { line: 0, path: [0, 1, 5] },
      [[0, 1, 5], [14, 15, 11, 7, 6], []],
    ],
    [
      "つないだ線の終わりの近くを通ると、始まりの側を残す",
      connected,
      { line: 2, path: [10, 11] },
      [[], [4, 5, 6, 7], [10, 11]],
    ],
    [
      "つないだ線を2か所で通ると、両方の外側の長い方を残す",
      connected,
      { line: 0, path: [3, 7, 11] },
      [[3, 7, 11], [4, 5, 6], []],
    ],
    [
      "丸だけまで縮めた線は、引いていない線にする",
      drawing,
      { line: 1, path: [4] },
      [[], [], []],
    ],
  ] as const;

  test.each(cases)("%sこと", (_, lines, grip, expected) => {
    const drawn = drawLineConnectGrip(board, lines, grip, []);

    expect(drawn).toEqual(expected);
  });

  test("握ったときの道筋のままなら、線を変えないこと", () => {
    const drawn = drawLineConnectGrip(
      board,
      connected,
      { line: 1, path: [4, 5] },
      [4, 5],
    );

    expect(drawn).toBe(connected);
  });
});

describe("でたらめに引いた線", () => {
  const random = createProblemSeededRandom("line-connect-transitions");
  const cells = Array.from({ length: 16 }, (_, cell) => cell);

  function drawRandomly(lines: LineConnectLines): LineConnectLines {
    const start = gripLineConnectCell(
      board,
      lines,
      pickProblemValue(cells, random),
    );
    if (start === null) {
      return lines;
    }
    let grip = start;
    for (let count = 0; count < 8; count += 1) {
      const step = stepLineConnectGrip(
        board,
        grip,
        pickProblemValue(cells, random),
      );
      if (step.kind !== "rejected") {
        grip = { ...grip, path: step.path };
      }
      if (step.kind === "connected") {
        break;
      }
    }
    return drawLineConnectGrip(board, lines, grip, start.path);
  }

  const states: LineConnectLines[] = [createInitialLineConnectLines(board)];
  for (let count = 0; count < 400; count += 1) {
    states.push(drawRandomly(states.at(-1)!));
  }

  function keepsRules(lines: LineConnectLines): boolean {
    const drawnCells = lines.flat();
    return (
      new Set(drawnCells).size === drawnCells.length &&
      lines.every(
        (path, line) =>
          path.length === 0 ||
          (path.length >= 2 &&
            board.pairs[line]!.includes(path[0]!) &&
            path.every(
              (cell, index) =>
                index === 0 ||
                (areLineConnectCellsAdjacent(board, path[index - 1]!, cell) &&
                  (findLineConnectTerminalLine(board, cell) === null ||
                    (index === path.length - 1 &&
                      isLineConnectPathConnected(board, line, path)))),
            )),
      )
    );
  }

  test("どの盤面でも、線が丸から1マスずつ続き、重ならず、ほかの丸を通らないこと", () => {
    const brokenStates = states.filter((lines) => !keepsRules(lines));

    expect(brokenStates).toEqual([]);
  });

  test("引く・切る・つなぐを含む盤面を通っていること", () => {
    const connectedCount = states.filter((lines) =>
      lines.some((path, line) => isLineConnectPathConnected(board, line, path)),
    ).length;

    expect(connectedCount).toBeGreaterThan(0);
  });
});
