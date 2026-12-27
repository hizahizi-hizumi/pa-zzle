import { gripLineConnectBasting } from "@/games/line-connect/puzzle/basting";
import {
  areLineConnectCellsAdjacent,
  findLineConnectTerminalLine,
  getLineConnectCellPosition,
  type LineConnectBoard,
  listLineConnectCells,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  createConnectedLineConnectLine,
  createInitialLineConnectLines,
  findLineConnectRoute,
  haveSameLineConnectLines,
  type LineConnectLine,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import {
  connectLineConnectRoute,
  drawLineConnectGrip,
  gripLineConnectCell,
  type LineConnectGrip,
  moveLineConnectGrip,
  stepLineConnectGrip,
  traceLineConnectBastingGrip,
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
const none: LineConnectLine = [[], []];

function createGrip(overrides: Partial<LineConnectGrip>): LineConnectGrip {
  return {
    line: 1,
    side: 0,
    path: [4],
    otherPath: [14],
    gripped: [4],
    splitCell: null,
    ...overrides,
  };
}

describe("gripLineConnectCell", () => {
  const lines: LineConnectLines = [
    createConnectedLineConnectLine([0, 1, 2, 3]),
    [
      [4, 5, 6],
      [14, 15],
    ],
    none,
  ];
  const cases = [
    ["引きかけの線の丸", 4, { side: 0, path: [4], otherPath: [14, 15] }],
    [
      "引きかけの線の先端",
      6,
      { side: 0, path: [4, 5, 6], otherPath: [14, 15] },
    ],
    ["引きかけの線の途中", 5, { side: 0, path: [4, 5], otherPath: [14, 15] }],
    [
      "2つ目の丸の側の先端",
      15,
      { side: 1, path: [14, 15], otherPath: [4, 5, 6] },
    ],
    ["線の無い組の丸", 13, { side: 1, path: [13], otherPath: [10] }],
    ["つながった線の1つ目の丸", 0, { side: 0, path: [0], otherPath: [3] }],
    ["つながった線の2つ目の丸", 3, { side: 1, path: [3], otherPath: [0] }],
  ] as const;

  test.each(cases)(
    "%sを握ると、握った側ともう一方の側を返すこと",
    (_, cell, expected) => {
      const grip = gripLineConnectCell(board, lines, cell, null);

      expect(grip).toMatchObject({ ...expected, splitCell: null });
    },
  );

  test("空いたマスは握れないこと", () => {
    const grip = gripLineConnectCell(board, lines, 9, null);

    expect(grip).toBeNull();
  });

  describe("つながった線の途中を握った場合", () => {
    const route = [4, 5, 6, 7, 11, 15, 14];
    const connected: LineConnectLines = [
      none,
      createConnectedLineConnectLine(route),
      none,
    ];
    const splitCases = [
      ["線に沿って1つ目の丸の向き", 7, 6, 0, [4, 5, 6, 7], [14, 15, 11]],
      ["線に沿って2つ目の丸の向き", 6, 7, 1, [14, 15, 11, 7, 6], [4, 5]],
      ["線の角を斜めに1つ目の丸の向き", 11, 6, 0, [4, 5, 6, 7, 11], [14, 15]],
      ["線の角を斜めに2つ目の丸の向き", 6, 11, 1, [14, 15, 11, 7, 6], [4, 5]],
      ["線を離れて1つ目の丸に近いマス", 5, 1, 1, [14, 15, 11, 7, 6, 5], [4]],
      [
        "線を離れて、どちらの丸へも同じ遠さのマス",
        5,
        9,
        1,
        [14, 15, 11, 7, 6, 5],
        [4],
      ],
      ["線を離れて2つ目の丸に近いマス", 11, 10, 0, [4, 5, 6, 7, 11], [14, 15]],
    ] as const;

    test.each(splitCases)(
      "%sへ動くと、そこで分け、延ばす側を選ぶこと",
      (_, cell, toward, side, path, otherPath) => {
        const grip = gripLineConnectCell(board, connected, cell, toward);

        expect(grip).toMatchObject({
          side,
          path,
          otherPath,
          splitCell: cell,
        });
      },
    );
  });
});

describe("stepLineConnectGrip", () => {
  const grip = createGrip({ path: [4, 5, 9], otherPath: [14, 15, 11] });
  const split = createGrip({
    path: [4, 5, 6, 7, 3, 2],
    otherPath: [14, 15, 11],
    gripped: [4, 5, 6, 7],
    splitCell: 7,
  });
  const cases = [
    ["空いた隣のマス", grip, 8, { kind: "extended", path: [4, 5, 9, 8] }],
    ["直前のマス", grip, 5, { kind: "retracted", path: [4, 5] }],
    ["離れたマス", grip, 7, { kind: "rejected", reason: "not-adjacent" }],
    ["ほかの組の丸", grip, 10, { kind: "rejected", reason: "other-terminal" }],
    [
      "自分の側の、直前でないマス",
      createGrip({ path: [4, 5, 9, 8] }),
      4,
      { kind: "rejected", reason: "own-line" },
    ],
    [
      "線の無い相手の丸",
      createGrip({ path: [4, 5, 6, 7, 11, 15] }),
      14,
      { kind: "connected", line: 1, route: [4, 5, 6, 7, 11, 15, 14] },
    ],
    [
      "もう一方の側の先端",
      createGrip({ path: [4, 5, 6, 7], otherPath: [14, 15, 11] }),
      11,
      { kind: "connected", line: 1, route: [4, 5, 6, 7, 11, 15, 14] },
    ],
    [
      "もう一方の側の途中",
      createGrip({ path: [4, 5, 9, 8], otherPath: [14, 13, 12, 0] }),
      12,
      { kind: "connected", line: 1, route: [4, 5, 9, 8, 12, 13, 14] },
    ],
    [
      "2つ目の丸から延ばした線が触れたマス",
      createGrip({ side: 1, path: [14, 15, 11], otherPath: [4, 5, 6, 7] }),
      7,
      { kind: "connected", line: 1, route: [4, 5, 6, 7, 11, 15, 14] },
    ],
    [
      "分けた所より手前の自分の側",
      split,
      6,
      { kind: "connected", line: 1, route: [4, 5, 6, 2, 3, 7, 11, 15, 14] },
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
      createGrip({ path: [4, 5] }),
      { from: 5, to: 2, horizontalFirst: true },
      { kind: "extended", path: [4, 5, 6, 2] },
    ],
    [
      "斜めに移ると、縦を先に通って進む",
      createGrip({ path: [4, 5] }),
      { from: 5, to: 2, horizontalFirst: false },
      { kind: "extended", path: [4, 5, 1, 2] },
    ],
    [
      "先に通る角がほかの丸なら、もう一方の角を通る",
      createGrip({ line: 0, path: [0, 1, 5], otherPath: [3] }),
      { from: 5, to: 8, horizontalFirst: true },
      { kind: "extended", path: [0, 1, 5, 9, 8] },
    ],
    [
      "どちらの角もほかの丸なら、進まない",
      createGrip({ path: [4, 5, 9] }),
      { from: 9, to: 14, horizontalFirst: true },
      { kind: "unchanged" },
    ],
    [
      "2マス前へ斜めに戻ると、角ごと縮む",
      createGrip({ path: [4, 5, 6, 2] }),
      { from: 2, to: 5, horizontalFirst: true },
      { kind: "retracted", path: [4, 5] },
    ],
    [
      "自分の側に触れても巻き戻さない",
      createGrip({ path: [4, 5, 9, 8] }),
      { from: 8, to: 4, horizontalFirst: false },
      { kind: "unchanged" },
    ],
    [
      "先端からほかの丸へ入ると、通れないことを返す",
      createGrip({ path: [4, 5, 6] }),
      { from: 6, to: 10, horizontalFirst: false },
      { kind: "rejected", reason: "other-terminal" },
    ],
    [
      "指が先端を離れている間は、ほかの丸へ入っても何もしない",
      createGrip({ path: [4, 5, 6] }),
      { from: 11, to: 10, horizontalFirst: true },
      { kind: "unchanged" },
    ],
    [
      "離れていた指が先端の隣へ戻ると、そこへ進む",
      createGrip({ path: [4, 5, 6] }),
      { from: 11, to: 7, horizontalFirst: false },
      { kind: "extended", path: [4, 5, 6, 7] },
    ],
  ] as const;

  test.each(cases)("%sこと", (_, grip, step, expected) => {
    const trace = traceLineConnectGrip(board, grip, step);

    expect(trace).toEqual(expected);
  });

  describe("つながった線の角を、線に沿って斜めになぞった場合", () => {
    const wideBoard = { width: 5, height: 5, pairs: [[0, 24]] } as const;
    const wideRoute = [0, 1, 2, 3, 4, 9, 14, 19, 24];
    const cornerCases = (
      [
        [
          "2つ目の丸の向き",
          wideBoard,
          wideRoute,
          { from: 3, to: 9, horizontalFirst: false },
          [24, 19, 14, 9],
        ],
        [
          "1つ目の丸の向き",
          wideBoard,
          wideRoute,
          { from: 9, to: 3, horizontalFirst: true },
          [0, 1, 2, 3],
        ],
        [
          "反対の角がほかの丸の向き",
          parseLineConnectBoard([
            "AB...",
            "....B",
            ".CD..",
            "....C",
            "..D..",
            ".A...",
          ]),
          [0, 5, 10, 15, 16, 21, 20, 25, 26],
          { from: 10, to: 16, horizontalFirst: true },
          [26, 25, 20, 21, 16],
        ],
      ] as const
    ).map(
      ([name, cornerBoard, route, step, expected]) =>
        [
          name,
          {
            board: cornerBoard,
            step,
            expected,
            grip: gripLineConnectCell(
              cornerBoard,
              cornerBoard.pairs.map((_, line) =>
                line === 0 ? createConnectedLineConnectLine(route) : none,
              ),
              step.from,
              step.to,
            )!,
          },
        ] as const,
    );

    test.each(cornerCases)(
      "%sへ、線に沿って縮むこと",
      (_, { board: cornerBoard, grip, step, expected }) => {
        const trace = traceLineConnectGrip(cornerBoard, grip, step);

        expect(trace).toEqual({ kind: "retracted", path: expected });
      },
    );
  });

  const openBoard = {
    width: 4,
    height: 4,
    pairs: [
      [0, 12],
      [4, 14],
    ],
  } as const;
  const joiningCornerCases = [
    [
      "先に通る角がもう一方の側でも、通り抜ける",
      createGrip({ path: [4, 5, 6], otherPath: [14, 15, 11, 7] }),
      { from: 6, to: 3, horizontalFirst: true },
      { kind: "extended", path: [4, 5, 6, 7, 3] },
    ],
    [
      "触れたもう一方の側の角を斜めになぞると、線に沿って曲がる",
      createGrip({ path: [4, 5, 6, 7], otherPath: [14, 10, 11, 7] }),
      { from: 7, to: 10, horizontalFirst: true },
      { kind: "extended", path: [4, 5, 6, 7, 11, 10] },
    ],
    [
      "分けたばかりの線では、もう一方の側の角でつなぎ戻さず、別の角を通る",
      createGrip({
        path: [4, 5, 6],
        otherPath: [14, 15, 11, 7],
        gripped: [4, 5, 6],
        splitCell: 6,
      }),
      { from: 6, to: 3, horizontalFirst: true },
      { kind: "extended", path: [4, 5, 6, 2, 3] },
    ],
  ] as const;

  test.each(joiningCornerCases)("%sこと", (_, grip, step, expected) => {
    const trace = traceLineConnectGrip(openBoard, grip, step);

    expect(trace).toEqual(expected);
  });
});

describe("traceLineConnectBastingGrip", () => {
  const openBoard = { width: 4, height: 4, pairs: [] };
  const basting = [4, 5, 6, 10, 14];
  const directions = [
    ["終わりの端の向き", 5, 10, [4, 5, 6, 10]],
    ["始めの端の向き", 10, 5, [14, 10, 6, 5]],
  ] as const;
  const cases = directions.flatMap(([direction, from, to, path]) =>
    [true, false].map(
      (horizontalFirst) =>
        [
          `${direction}（${horizontalFirst ? "横" : "縦"}を先に通る動き）`,
          { from, to, horizontalFirst },
          path,
        ] as const,
    ),
  );

  test.each(cases)(
    "途中を握って角を斜めになぞると、下書きの線に沿って曲がること: %s",
    (_, step, path) => {
      const trace = traceLineConnectBastingGrip(
        openBoard,
        [],
        gripLineConnectBasting([basting], step.from, step.to),
        step,
      );

      expect(trace).toEqual({ kind: "extended", path });
    },
  );
});

describe("drawLineConnectGrip", () => {
  const connected: LineConnectLines = [
    none,
    createConnectedLineConnectLine([4, 5, 6, 7, 11, 15, 14]),
    none,
  ];
  const strands: LineConnectLines = [
    none,
    [
      [4, 5, 6, 7],
      [14, 15, 11],
    ],
    none,
  ];
  const redLine = { line: 0, otherPath: [3] };

  const cases = [
    [
      "つながった線を通ると、通ったマスで切れて両側が残る",
      connected,
      createGrip({ ...redLine, path: [0, 1, 2, 6] }),
      [
        [[0, 1, 2, 6], []],
        [
          [4, 5],
          [14, 15, 11, 7],
        ],
        none,
      ],
    ],
    [
      "丸の隣で切れた側は、線を残さない",
      connected,
      createGrip({ ...redLine, path: [0, 1, 5] }),
      [[[0, 1, 5], []], [[], [14, 15, 11, 7, 6]], none],
    ],
    [
      "つながった線を2か所で通ると、間の切れ端は残さない",
      connected,
      createGrip({ ...redLine, side: 1, path: [3, 7, 11], otherPath: [0] }),
      [
        [[], [3, 7, 11]],
        [
          [4, 5, 6],
          [14, 15],
        ],
        none,
      ],
    ],
    [
      "引きかけの線を通ると、通られた側だけが丸の近くまで縮む",
      strands,
      createGrip({ ...redLine, path: [0, 1, 2, 6] }),
      [
        [[0, 1, 2, 6], []],
        [
          [4, 5],
          [14, 15, 11],
        ],
        none,
      ],
    ],
    [
      "片側を引き直しても、もう一方の側を残す",
      strands,
      createGrip({ path: [4, 8], otherPath: [14, 15, 11] }),
      [
        none,
        [
          [4, 8],
          [14, 15, 11],
        ],
        none,
      ],
    ],
    [
      "丸だけまで縮めた側は、引いていない線にする",
      strands,
      createGrip({ path: [4], otherPath: [14, 15, 11] }),
      [none, [[], [14, 15, 11]], none],
    ],
    [
      "もう一方の側を通り抜けると、通ったマスより丸に近い所だけを残す",
      strands,
      createGrip({ path: [4, 5, 6, 7, 11, 10], otherPath: [14, 15, 11] }),
      [
        none,
        [
          [4, 5, 6, 7, 11, 10],
          [14, 15],
        ],
        none,
      ],
    ],
    [
      "反対の丸まで着くと、1本につながる",
      strands,
      createGrip({
        side: 1,
        path: [14, 15, 11, 7, 6, 5, 4],
        otherPath: [4, 5, 6, 7],
      }),
      connected,
    ],
  ] as const;

  test.each(cases)("%sこと", (_, lines, grip, expected) => {
    const drawn = drawLineConnectGrip(board, lines, grip);

    expect(drawn).toEqual(expected);
  });
});

describe("connectLineConnectRoute", () => {
  test("つないだ道筋が通ったほかの線を、両側を残して切ること", () => {
    const lines: LineConnectLines = [
      none,
      createConnectedLineConnectLine([4, 5, 6, 7, 11, 15, 14]),
      none,
    ];
    const connected = connectLineConnectRoute(
      board,
      lines,
      0,
      [0, 1, 2, 6, 7, 3],
    );

    expect(connected).toEqual([
      [[0, 1, 2, 6, 7, 3], []],
      [
        [4, 5],
        [14, 15, 11],
      ],
      none,
    ]);
  });
});

function isAround(board: LineConnectBoard, from: number, to: number): boolean {
  const start = getLineConnectCellPosition(board, from);
  const end = getLineConnectCellPosition(board, to);
  return (
    from !== to &&
    Math.abs(start.row - end.row) <= 1 &&
    Math.abs(start.column - end.column) <= 1
  );
}

type RandomStrokes = {
  /** なぞっている途中の姿と、離した後の姿。 */
  states: LineConnectLines[];
  /** 1マス進んでから来た道を戻ったときの、進む前と戻った後の姿。 */
  returned: { before: LineConnectLines; after: LineConnectLines }[];
  /** 握る側が替わった回数。 */
  turnedCount: number;
};

function strokeRandomly(board: LineConnectBoard): RandomStrokes {
  const random = createProblemSeededRandom("line-connect-transitions");
  const cells = listLineConnectCells(board);
  const strokes: RandomStrokes = {
    states: [createInitialLineConnectLines(board)],
    returned: [],
    turnedCount: 0,
  };

  function pickAround(from: number, avoided?: number): number {
    return pickProblemValue(
      cells.filter((cell) => cell !== avoided && isAround(board, from, cell)),
      random,
    );
  }

  function stepBack(
    lines: LineConnectLines,
    grip: LineConnectGrip,
    to: number,
  ): LineConnectLines {
    const back = traceLineConnectGrip(board, grip, {
      from: grip.path.at(-1)!,
      to,
      horizontalFirst: true,
    });
    return back.kind === "retracted"
      ? drawLineConnectGrip(board, lines, moveLineConnectGrip(grip, back))
      : lines;
  }

  function stroke(lines: LineConnectLines): LineConnectLines {
    const start = pickProblemValue(cells, random);
    let to = pickAround(start);
    let grip = gripLineConnectCell(board, lines, start, to);
    if (grip === null) {
      return lines;
    }
    let finger = start;
    for (let count = 0; count < 12; count += 1) {
      const step = traceLineConnectGrip(board, grip, {
        from: finger,
        to,
        horizontalFirst: random() < 0.5,
      });
      if (step.kind === "connected") {
        return connectLineConnectRoute(board, lines, grip.line, step.route);
      }
      if (step.kind === "extended" || step.kind === "retracted") {
        const before = drawLineConnectGrip(board, lines, grip);
        const head = grip.path.at(-1)!;
        grip = moveLineConnectGrip(grip, step);
        strokes.states.push(drawLineConnectGrip(board, lines, grip));
        strokes.turnedCount += step.grip === undefined ? 0 : 1;
        if (
          step.kind === "extended" &&
          areLineConnectCellsAdjacent(board, head, to)
        ) {
          strokes.returned.push({ before, after: stepBack(lines, grip, head) });
        }
      }
      finger = grip.path.at(-1)!;
      // 来た道ばかり戻ると、輪を描いて自分の線に触れることがほとんど無い。
      to = pickAround(finger, random() < 0.9 ? grip.path.at(-2) : undefined);
    }
    return drawLineConnectGrip(board, lines, grip);
  }

  for (let count = 0; count < 600; count += 1) {
    strokes.states.push(stroke(strokes.states.at(-1)!));
  }
  return strokes;
}

function isPathFromTerminal(
  board: LineConnectBoard,
  path: readonly number[],
  terminal: number,
  goal: number | null,
): boolean {
  return (
    path.length === 0 ||
    (path.length >= 2 &&
      path[0] === terminal &&
      path.every(
        (cell, index) =>
          index === 0 ||
          (areLineConnectCellsAdjacent(board, path[index - 1]!, cell) &&
            (findLineConnectTerminalLine(board, cell) === null ||
              (index === path.length - 1 && cell === goal))),
      ))
  );
}

function keepsRules(board: LineConnectBoard, lines: LineConnectLines): boolean {
  const drawnCells = lines.flat(2);
  return (
    new Set(drawnCells).size === drawnCells.length &&
    lines.every(function keepsLineRules([startPath, goalPath], line) {
      const [start, goal] = board.pairs[line]!;
      return (
        isPathFromTerminal(board, startPath, start, goal) &&
        isPathFromTerminal(board, goalPath, goal, null) &&
        (findLineConnectRoute(board, lines, line) === null ||
          goalPath.length === 0)
      );
    })
  );
}

describe("gripLineConnectCell・traceLineConnectGrip・drawLineConnectGrip", () => {
  const cases = (
    [
      ["丸の多い盤面", board],
      [
        "丸の少ない盤面",
        parseLineConnectBoard(["A...", "..B.", ".A..", "...B"]),
      ],
    ] as const
  ).map(
    ([name, randomBoard]) =>
      [name, { board: randomBoard, ...strokeRandomly(randomBoard) }] as const,
  );

  test.each(cases)(
    "%sをどう引いても、線がそれぞれの丸から1マスずつ続き、重ならず、ほかの丸を通らないこと",
    (_, { board: randomBoard, states }) => {
      const brokenStates = states.filter(
        (lines) => !keepsRules(randomBoard, lines),
      );

      expect(brokenStates).toEqual([]);
    },
  );

  test.each(cases)(
    "%sで1マス進んで来た道を戻ると、進む前の姿に戻ること",
    (_, { returned }) => {
      const changed = returned.filter(
        ({ before, after }) => !haveSameLineConnectLines(before, after),
      );

      expect(changed).toEqual([]);
    },
  );

  test.each(cases)(
    "%sで、つながった線、両側から引いた線、握る側の替わりのどれも通っていること",
    (_, { board: randomBoard, states, turnedCount }) => {
      const connectedCount = states.filter((lines) =>
        lines.some((_line, line) =>
          findLineConnectRoute(randomBoard, lines, line),
        ),
      ).length;
      const bothSidesCount = states.filter((lines) =>
        lines.some(([start, goal]) => start.length > 0 && goal.length > 0),
      ).length;

      expect(
        Math.min(connectedCount, bothSidesCount, turnedCount),
      ).toBeGreaterThan(0);
    },
  );
});
