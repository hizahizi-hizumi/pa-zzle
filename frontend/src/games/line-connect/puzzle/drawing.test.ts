import {
  type LineConnectBoard,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  cancelLineConnectStroke,
  canLineConnectSelectionReach,
  createLineConnectDrawing,
  endLineConnectStroke,
  findLineConnectHeldHead,
  findLineConnectStrokeGoal,
  getLineConnectShownBastings,
  getLineConnectShownLines,
  type LineConnectDrawing,
  moveLineConnectSelection,
  releaseLineConnectSelection,
  replaceLineConnectThreads,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import {
  createConnectedLineConnectLine,
  findLineConnectRoute,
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
  on: LineConnectBoard = board,
): LineConnectDrawing {
  const [pressed, ...rest] = cells;
  let current = beginLineConnectStroke(drawing, pressed!);
  let from = pressed!;
  for (const to of rest) {
    current = traceLineConnectStroke(on, current, {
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
  bastings: [],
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
      bastings: [],
      stroke: null,
      selectedCell: null,
    });
  });

  describe("同じ組のもう一方の側に触れた場合", () => {
    const openBoard: LineConnectBoard = {
      width: 4,
      height: 4,
      pairs: [[4, 14]],
    };
    const tips = [4, 5, 6, 7];
    const middle = [4, 5, 9, 8, 12];
    const route = [4, 5, 6, 7, 11, 15, 14];
    const joined = createConnectedLineConnectLine(route);

    function createDrawing(line: LineConnectLine): LineConnectDrawing {
      return { ...drawn, lines: [line] };
    }

    const joiningCases = [
      ["先端どうし", [tips, []], [14, 15, 11, 7], joined],
      ["途中", [middle, []], [14, 15, 11, 7, 6, 5], joined],
      [
        "途中をつかんで分けた線の、残した側",
        joined,
        [6, 10, 11],
        createConnectedLineConnectLine([4, 5, 6, 10, 11, 15, 14]),
      ],
      [
        "途中をつかんで分けた線の、延ばした側の手前",
        joined,
        [11, 10, 9, 5],
        createConnectedLineConnectLine([4, 5, 9, 10, 11, 15, 14]),
      ],
    ] as const satisfies readonly (readonly [
      string,
      LineConnectLine,
      readonly number[],
      LineConnectLine,
    ])[];

    test.each(joiningCases)(
      "%sに触れると、つながった姿を仮に見せること",
      (_, line, cells) => {
        const drawing = createDrawing(line);
        const traced = trace(drawing, cells, openBoard);
        const shown = getLineConnectShownLines(openBoard, traced);

        expect(findLineConnectRoute(openBoard, shown, 0)).not.toBeNull();
        expect(traced.lines).toBe(drawing.lines);
        expect(traced.stroke).not.toBeNull();
      },
    );

    test.each(joiningCases)(
      "%sに触れて離すと、余りを消してつながり、選びを外すこと",
      (_, line, cells, expected) => {
        const { drawing: ended } = endLineConnectStroke(
          openBoard,
          trace(createDrawing(line), cells, openBoard),
        );

        expect(ended).toEqual(createDrawing(expected));
      },
    );

    const continuingCases = [
      [
        "先端から離れると、触れたマスだけで切れる",
        [tips, []],
        [14, 15, 11, 7, 3],
        [
          [4, 5, 6],
          [14, 15, 11, 7, 3],
        ],
      ],
      [
        "途中から離れると、丸につながる側だけが残る",
        [middle, []],
        [14, 15, 11, 10, 9, 13],
        [
          [4, 5],
          [14, 15, 11, 10, 9, 13],
        ],
      ],
      [
        "丸から遠ざかる向きへ沿うと、つながらない",
        [middle, []],
        [14, 15, 11, 10, 9, 8],
        [
          [4, 5],
          [14, 15, 11, 10, 9, 8],
        ],
      ],
      [
        "丸の方へ沿うと、つながったままになる",
        [middle, []],
        [14, 13, 9, 5],
        createConnectedLineConnectLine([4, 5, 9, 13, 14]),
      ],
      [
        "分けた線の手前を通り抜けると、反対の丸から延ばした線になる",
        joined,
        [11, 10, 9, 5, 1],
        [[], [14, 15, 11, 10, 9, 5, 1]],
      ],
      [
        "触れた所から来た道を戻ると、触れる前の姿に戻る",
        joined,
        [11, 10, 9, 5, 9],
        [
          [4, 5, 6, 7, 11, 10, 9],
          [14, 15],
        ],
      ],
    ] as const satisfies readonly (readonly [
      string,
      LineConnectLine,
      readonly number[],
      LineConnectLine,
    ])[];

    test.each(continuingCases)("離さずに%sこと", (_, line, cells, expected) => {
      const shown = getLineConnectShownLines(
        openBoard,
        trace(createDrawing(line), cells, openBoard),
      );

      expect(shown).toEqual([expected]);
    });

    test("線に沿って反対の丸まで着くと、離すのを待たずに確定すること", () => {
      const traced = trace(
        createDrawing([tips, []]),
        [14, 15, 11, 7, 6, 5, 4],
        openBoard,
      );

      expect(traced).toEqual(createDrawing(joined));
    });
  });

  describe("つながったまっすぐな線の途中をつかんで、遠回りして線へ戻った場合", () => {
    const straightRoute = [10, 11, 12, 13, 14];
    const detours = [
      ["手前へ回る", [13, 8, 7, 6, 11], [10, 11, 6, 7, 8, 13, 14]],
      ["先へ回る", [11, 6, 7, 8, 13], [10, 11, 6, 7, 8, 13, 14]],
      [
        "反対側を手前へ回る",
        [13, 18, 17, 16, 11],
        [10, 11, 16, 17, 18, 13, 14],
      ],
      ["反対側を先へ回る", [11, 16, 17, 18, 13], [10, 11, 16, 17, 18, 13, 14]],
    ] as const;
    const placements = [
      ["横の線", (cell: number) => cell],
      ["縦の線", (cell: number) => (cell % 5) * 5 + Math.floor(cell / 5)],
      ["逆向きの線", (cell: number) => 24 - cell],
    ] as const;
    const cases = placements.flatMap(([placement, place]) =>
      detours.map(function createCase([detour, cells, route]) {
        const straight = straightRoute.map(place);
        const board: LineConnectBoard = {
          width: 5,
          height: 5,
          pairs: [[straight[0]!, straight.at(-1)!]],
        };
        const drawing: LineConnectDrawing = {
          lines: [createConnectedLineConnectLine(straight)],
          bastings: [],
          stroke: null,
          selectedCell: null,
        };
        return [
          `${placement}で${detour}`,
          {
            board,
            drawing,
            cells: cells.map(place),
            route: route.map(place),
          },
        ] as const;
      }),
    );

    test.each(cases)(
      "%sと、遠回りした線としてつながること",
      (_, { board, drawing, cells, route }) => {
        const { drawing: ended } = endLineConnectStroke(
          board,
          trace(drawing, cells, board),
        );

        expect(ended.lines[0]).toEqual(createConnectedLineConnectLine(route));
      },
    );

    test.each(cases)(
      "%s途中で指を離しても、続きから戻るとつながること",
      (_, { board, drawing, cells, route }) => {
        const released = endLineConnectStroke(
          board,
          trace(drawing, cells.slice(0, 3), board),
        );
        const { drawing: ended } = endLineConnectStroke(
          board,
          trace(released.drawing, cells.slice(2), board),
        );

        expect(ended.lines[0]).toEqual(createConnectedLineConnectLine(route));
      },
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
    const { drawing: ended } = endLineConnectStroke(
      board,
      trace(drawn, [10, 6, 2]),
    );

    expect(ended).toEqual({
      lines: [none, [[4, 5], []], [[10, 6, 2], []]],
      bastings: [],
      stroke: null,
      selectedCell: 2,
    });
  });

  test("反対の丸から引いた線を足しても、先に引いた側を残すこと", () => {
    const { drawing: ended } = endLineConnectStroke(
      board,
      trace(drawn, [14, 15]),
    );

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
      const { drawing: ended } = endLineConnectStroke(
        board,
        trace(drawing, [cell]),
      );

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
      bastings: [],
      stroke: null,
      selectedCell: 1,
    };

    test("もう一方の先端を押しただけで離すと、つながること", () => {
      const { drawing: ended } = endLineConnectStroke(
        board,
        trace(adjacentTips, [2]),
      );

      expect(ended).toEqual({
        lines: [createConnectedLineConnectLine([0, 1, 2, 3]), none, none],
        bastings: [],
        stroke: null,
        selectedCell: null,
      });
    });

    const crossingTips: LineConnectDrawing = {
      ...adjacentTips,
      lines: [
        none,
        [
          [4, 5, 9],
          [14, 15, 11, 7, 6],
        ],
        none,
      ],
    };
    const keptCases = [
      ["線の途中を選んでいる", { ...crossingTips, selectedCell: 5 }, 6],
      ["線の途中を押した", { ...crossingTips, selectedCell: 6 }, 5],
    ] as const;

    test.each(keptCases)(
      "%sときは、隣り合っていてもつながずに選び直すこと",
      (_, drawing, pressedCell) => {
        const { drawing: ended } = endLineConnectStroke(
          board,
          trace(drawing, [pressedCell]),
        );

        expect(ended).toEqual({ ...drawing, selectedCell: pressedCell });
      },
    );

    describe("つながった線を途中で分けて、延ばした側の丸の隣まで来た場合", () => {
      // 0  1  2
      // 3  4  5
      const smallBoard = parseLineConnectBoard(["A..", "..A"]);
      const split: LineConnectDrawing = {
        lines: [
          [
            [0, 3],
            [5, 4, 1, 2],
          ],
        ],
        bastings: [],
        stroke: null,
        selectedCell: 2,
        split: { line: 0, cell: 4 },
      };

      test("その丸を押すと、分けたもう一方の側とつながること", () => {
        const { drawing: ended } = endLineConnectStroke(
          smallBoard,
          trace(split, [5], smallBoard),
        );

        expect(ended.lines).toEqual([
          createConnectedLineConnectLine([0, 3, 4, 1, 2, 5]),
        ]);
      });

      test("分けた所が無ければ、つながずに丸を選ぶこと", () => {
        const { split: _split, ...unsplit } = split;
        const { drawing: ended } = endLineConnectStroke(
          smallBoard,
          trace(unsplit, [5], smallBoard),
        );

        expect(ended).toEqual({ ...unsplit, selectedCell: 5 });
      });
    });

    test("指が別のマスへ動いてから離すと、線が変わらなくてもつながないこと", () => {
      const wandered = traceLineConnectStroke(board, trace(adjacentTips, [2]), {
        from: 11,
        to: 15,
        horizontalFirst: true,
      });
      const { drawing: ended } = endLineConnectStroke(board, wandered.drawing);

      expect(ended.lines).toBe(adjacentTips.lines);
    });

    test("もう一方の先端から引いて戻して離すと、つながずに選び直すこと", () => {
      const { drawing: ended } = endLineConnectStroke(
        board,
        trace(adjacentTips, [2, 6, 2]),
      );

      expect(ended).toEqual({ ...adjacentTips, selectedCell: 2 });
    });
  });

  test("元と同じ道筋を引き直したときは、線を変えないこと", () => {
    const { drawing: ended } = endLineConnectStroke(
      board,
      trace(drawn, [4, 5, 6, 7]),
    );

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
      bastings: [],
      stroke: null,
      selectedCell: 7,
    };
    const cancelled = cancelLineConnectStroke(trace(selected, [10, 6, 2]));

    expect(cancelled).toEqual(selected);
  });
});

describe("beginLineConnectStroke", () => {
  const selected: LineConnectDrawing = {
    lines: [none, [[4, 5], []], none],
    bastings: [],
    stroke: null,
    selectedCell: 5,
  };
  const cases = [
    ["選んだ先端の隣の空いたマス", 6, { line: null, cell: 6 }],
    ["離れた丸", 13, { line: 2, cell: 13 }],
  ] as const;

  test.each(cases)(
    "%sを押すと、線を変えずに、そのマスを握ること",
    (_, cell, expected) => {
      const begun = beginLineConnectStroke(selected, cell);
      const head = findLineConnectHeldHead(board, begun);

      expect(head).toEqual(expected);
      expect(getLineConnectShownLines(board, begun)).toBe(selected.lines);
    },
  );
});

describe("空いたマスを押しただけで離したときの endLineConnectStroke", () => {
  const selected: LineConnectDrawing = {
    lines: [none, [[4, 5], []], none],
    bastings: [],
    stroke: null,
    selectedCell: 5,
  };

  test("選んだ先端の隣なら、線をそこへ延ばすこと", () => {
    const change = endLineConnectStroke(board, trace(selected, [6]));

    expect(change).toEqual({
      drawing: {
        ...selected,
        lines: [none, [[4, 5, 6], []], none],
        selectedCell: 6,
      },
      blockedStep: null,
    });
  });

  test("選んだ先端から離れていれば、選びを変えずに届かないことを返すこと", () => {
    const change = endLineConnectStroke(board, trace(selected, [15]));

    expect(change).toEqual({
      drawing: selected,
      blockedStep: { cell: 15, reason: "not-adjacent" },
    });
  });

  const startCases = [
    ["何も選んでいなければ", null],
    ["ほかの空いたマスを選んでいれば", 9],
  ] as const;

  test.each(startCases)(
    "%s、下書きの線を引き始めるマスとして選ぶこと",
    (_, selectedCell) => {
      const change = endLineConnectStroke(
        board,
        trace({ ...drawn, selectedCell }, [2]),
      );

      expect(change).toEqual({
        drawing: { ...drawn, selectedCell: 2 },
        blockedStep: null,
      });
    },
  );
});

describe("下書きの線のなぞり", () => {
  // 0  1  2  3
  // 4  5  6  7
  // 8  9 10 11
  // 12 13 14 15
  const wideBoard = parseLineConnectBoard(["A..A", "....", "....", "B..B"]);
  const basted: LineConnectDrawing = {
    lines: [none, none],
    bastings: [[4, 5, 6, 7]],
    stroke: null,
    selectedCell: null,
  };

  const startedBesideLine = beginLineConnectStroke(
    { ...basted, lines: [[[0, 1, 2], []], none], bastings: [] },
    5,
  );

  function draw(
    drawing: LineConnectDrawing,
    cells: readonly number[],
  ): LineConnectDrawing {
    return endLineConnectStroke(wideBoard, trace(drawing, cells, wideBoard))
      .drawing;
  }

  const cases = [
    [
      "線の先端を選んでいても、その隣の空いたマスからなぞると、線を延ばさず、下書きの線を引く",
      {
        ...basted,
        lines: [[[0, 1], []], none],
        bastings: [],
        selectedCell: 1,
      },
      [5, 6, 7],
      { lines: [[[0, 1], []], none], bastings: [[5, 6, 7]], selectedCell: 7 },
    ],
    [
      "端から反対の端まで戻ると、無くなる",
      basted,
      [7, 6, 5, 4],
      { lines: [none, none], bastings: [], selectedCell: null },
    ],
    [
      "ほかの下書きの線の端に入ると、1本になる",
      basted,
      [10, 11, 7],
      {
        lines: [none, none],
        bastings: [[10, 11, 7, 6, 5, 4]],
        selectedCell: 4,
      },
    ],
    [
      "ほかの下書きの線の端で曲がって離れると、つながらず、端のマスだけで切る",
      { ...basted, bastings: [[5, 6, 7]] },
      [1, 5, 9],
      {
        lines: [none, none],
        bastings: [
          [6, 7],
          [1, 5, 9],
        ],
        selectedCell: 9,
      },
    ],
    [
      "角を握って、すぐ先の端を越えると、元の下書きの線の続きとして延びる",
      { ...basted, bastings: [[6, 5, 4, 8]] },
      [4, 8, 9],
      { lines: [none, none], bastings: [[6, 5, 4, 8, 9]], selectedCell: 9 },
    ],
    [
      "途中を握って、線に沿って動くと、変わらない",
      basted,
      [6, 5],
      { lines: [none, none], bastings: [[4, 5, 6, 7]], selectedCell: 4 },
    ],
    [
      "丸に入ると、その組の線になる",
      basted,
      [4, 0],
      { lines: [[[0, 4, 5, 6, 7], []], none], bastings: [], selectedCell: 7 },
    ],
    [
      "線の先端に入ると、その線の続きになる",
      { ...basted, lines: [none, [[12, 8], []]] },
      [4, 8],
      {
        lines: [none, [[12, 8, 4, 5, 6, 7], []]],
        bastings: [],
        selectedCell: 7,
      },
    ],
    [
      "線が下書きの線の端に入ると、反対の端まで線になる",
      basted,
      [0, 4],
      { lines: [[[0, 4, 5, 6, 7], []], none], bastings: [], selectedCell: 7 },
    ],
    [
      "線が下書きの線の端で曲がって離れると、つながらず、端のマスだけで切る",
      basted,
      [0, 4, 8],
      {
        lines: [[[0, 4, 8], []], none],
        bastings: [[5, 6, 7]],
        selectedCell: 8,
      },
    ],
    [
      "線が下書きの線の端から途中まで沿って進むと、残りも線になる",
      basted,
      [0, 4, 5],
      { lines: [[[0, 4, 5, 6, 7], []], none], bastings: [], selectedCell: 7 },
    ],
    [
      "線が下書きの線の端から途中まで沿って進んで離れると、先の下書きの線は残る",
      basted,
      [0, 4, 5, 9],
      {
        lines: [[[0, 4, 5, 9], []], none],
        bastings: [[6, 7]],
        selectedCell: 9,
      },
    ],
    [
      "線が下書きの線の角を斜めに進むと、その線に沿って曲がる",
      { ...basted, bastings: [[4, 8, 9, 10]] },
      [0, 4, 9],
      { lines: [[[0, 4, 8, 9, 10], []], none], bastings: [], selectedCell: 10 },
    ],
    [
      "線が下書きの線の端に触れて戻ると、元のままになる",
      basted,
      [0, 4, 0],
      { lines: [none, none], bastings: [[4, 5, 6, 7]], selectedCell: 0 },
    ],
    [
      "つながった線は、通ったマスで下書きの線を切る",
      { ...basted, bastings: [[2, 6, 10, 9]] },
      [12, 8, 4, 5, 6, 7, 11, 15],
      {
        lines: [
          none,
          createConnectedLineConnectLine([12, 8, 4, 5, 6, 7, 11, 15]),
        ],
        bastings: [[10, 9]],
        selectedCell: null,
      },
    ],
  ] as const satisfies readonly (readonly [
    string,
    LineConnectDrawing,
    readonly number[],
    unknown,
  ])[];

  test.each(cases)("%sこと", (_, drawing, cells, expected) => {
    const drawnThreads = draw(drawing, cells);

    expect(drawnThreads).toEqual({ ...expected, stroke: null });
  });

  test("線の途中へ入ろうとすると、線を切らずに、通れないことを返すこと", () => {
    const change = traceLineConnectStroke(wideBoard, startedBesideLine, {
      from: 5,
      to: 1,
      horizontalFirst: true,
    });

    expect(change.blockedStep).toEqual({ cell: 1, reason: "stitched-line" });
    expect(change.drawing.lines).toBe(startedBesideLine.lines);
  });

  test("なぞっている間の線は、下書きの線を仮に切れた姿で見せ、確定した下書きの線を変えないこと", () => {
    const crossing = trace(
      { ...basted, bastings: [[5, 9, 10, 11]] },
      [12, 13, 9],
      wideBoard,
    );
    const shown = getLineConnectShownBastings(wideBoard, crossing);

    expect(shown).toEqual([[10, 11]]);
    expect(crossing.bastings).toEqual([[5, 9, 10, 11]]);
  });

  test("下書きの線の端に触れている間は、つながった線を仮に見せ、指のいるマスを先端にすること", () => {
    const touching = trace(basted, [0, 4], wideBoard);

    const shownLines = getLineConnectShownLines(wideBoard, touching);
    const shownBastings = getLineConnectShownBastings(wideBoard, touching);
    const head = findLineConnectHeldHead(wideBoard, touching);

    expect(shownLines[0]).toEqual([[0, 4, 5, 6, 7], []]);
    expect(shownBastings).toEqual([]);
    expect(touching.bastings).toBe(basted.bastings);
    expect(head).toEqual({ line: 0, cell: 4 });
  });

  const pressTipCases = [
    [
      "まだ引いていない丸を押しただけで離すと、その組の線になる",
      { ...basted, selectedCell: 4 },
      0,
      { lines: [[[0, 4, 5, 6, 7], []], none], bastings: [], selectedCell: 7 },
    ],
    [
      "線の先端を押しただけで離すと、その線の続きになる",
      { ...basted, lines: [none, [[12, 8], []]], selectedCell: 4 },
      8,
      {
        lines: [none, [[12, 8, 4, 5, 6, 7], []]],
        bastings: [],
        selectedCell: 7,
      },
    ],
    [
      "線を引いた側の丸を押しただけで離すと、つながらずに丸を選ぶ",
      { ...basted, lines: [[[0, 1], []], none], selectedCell: 4 },
      0,
      {
        lines: [[[0, 1], []], none],
        bastings: [[4, 5, 6, 7]],
        selectedCell: 0,
      },
    ],
    [
      "離れた丸を押しただけで離すと、つながらずに丸を選ぶ",
      { ...basted, selectedCell: 4 },
      12,
      { lines: [none, none], bastings: [[4, 5, 6, 7]], selectedCell: 12 },
    ],
  ] as const satisfies readonly (readonly [
    string,
    LineConnectDrawing,
    number,
    unknown,
  ])[];

  test.each(pressTipCases)(
    "下書きの線の端を選んで%sこと",
    (_, drawing, cell, expected) => {
      const pressed = draw(drawing, [cell]);

      expect(pressed).toEqual({ ...expected, stroke: null });
    },
  );

  const pressCases = [
    ["選んでいなければ、近い方の端を選ぶ", null, 5, [[4, 5, 6, 7]], 4],
    ["選んであれば、丸ごと外す", 7, 5, [], null],
    [
      "選んだ線の先端が下書きの線の途中の隣にあるだけなら、線を延ばさずに選ぶ",
      1,
      5,
      [[4, 5, 6, 7]],
      4,
    ],
  ] as const;

  test.each(pressCases)(
    "押しただけで離すと、%sこと",
    (_, selectedCell, cell, bastings, expected) => {
      const pressed = draw(
        { ...basted, lines: [[[0, 1], []], none], selectedCell },
        [cell],
      );

      expect(pressed.bastings).toEqual(bastings);
      expect(pressed.selectedCell).toBe(expected);
    },
  );

  test("選んだ線の先端の隣にある端を押しただけで離すと、下書きの線が線の続きになること", () => {
    const pressed = draw({ ...basted, selectedCell: 0 }, [4]);

    expect(pressed.lines[0]).toEqual([[0, 4, 5, 6, 7], []]);
    expect(pressed.bastings).toEqual([]);
  });

  test("選んだ空いたマスから矢印の向きへ引けること", () => {
    const { drawing } = moveLineConnectSelection(
      wideBoard,
      { ...basted, selectedCell: 9 },
      "right",
    );

    expect(drawing.bastings).toEqual([
      [4, 5, 6, 7],
      [9, 10],
    ]);
    expect(drawing.selectedCell).toBe(10);
  });
});

describe("canLineConnectSelectionReach", () => {
  const cases = [
    ["隣の空いたマス", 1, true],
    ["隣の下書きの線の端", 9, true],
    ["隣の下書きの線の途中", 6, false],
    ["同じ線の隣のマス", 4, false],
    ["離れた空いたマス", 15, false],
  ] as const;

  test.each(cases)("%sへ延びるかを返すこと", (_, cell, expected) => {
    const reachable = canLineConnectSelectionReach(
      board,
      {
        lines: [none, [[4, 5], []], none],
        bastings: [
          [9, 8],
          [2, 6, 7],
        ],
        stroke: null,
        selectedCell: 5,
      },
      cell,
    );

    expect(reachable).toBe(expected);
  });
});

describe("findLineConnectStrokeGoal", () => {
  const bothSides: LineConnectDrawing = {
    ...drawn,
    lines: [
      none,
      [
        [4, 5],
        [14, 15],
      ],
      none,
    ],
  };
  const cases = [
    ["1マス動いた後、線の無い相手の丸", trace(drawn, [0, 1]), 3],
    ["1マス動いた後、もう一方の側の先端", trace(bothSides, [5, 6]), 15],
    ["線を分けて1マス動いた後、残した側の先端", trace(connected, [6, 2]), 5],
    ["線を握っただけのとき、無し", trace(bothSides, [5]), null],
    ["つながった線の途中を握っただけのとき、無し", trace(connected, [6]), null],
    ["なぞっていないとき、無し", drawn, null],
  ] as const;

  test.each(cases)("%sを返すこと", (_, drawing, expected) => {
    const goal = findLineConnectStrokeGoal(drawing);

    expect(goal).toBe(expected);
  });
});

describe("moveLineConnectSelection", () => {
  const selected: LineConnectDrawing = {
    lines: [[[0, 1], []], [[4, 5], []], none],
    bastings: [],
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

describe("replaceLineConnectThreads", () => {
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
    const replaced = replaceLineConnectThreads(board, selected, {
      lines: [none, line, none],
      bastings: [],
    });

    expect(replaced.selectedCell).toBe(expected);
  });
});
