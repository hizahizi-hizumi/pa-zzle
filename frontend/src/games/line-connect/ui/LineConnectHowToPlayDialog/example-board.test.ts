import {
  countLineConnectExampleLeftoverCells,
  createLineConnectExampleBoard,
  findLineConnectExampleHint,
  isLineConnectExampleChanged,
  type LineConnectExampleBoard,
  listLineConnectExampleCandidates,
  listLineConnectExampleConnectedLines,
  operateLineConnectExample,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/example-board";
import {
  bastingExamples,
  connectRuleExample,
  coverageRuleExamples,
  crossingRuleExample,
  drawOperationExample,
  joinOperationExample,
  type LineConnectHowToPlayStroke,
  pressLineOperationExample,
  redrawOperationExample,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";

function stroke(
  example: LineConnectExampleBoard,
  cells: LineConnectHowToPlayStroke,
): LineConnectExampleBoard {
  const [start, ...rest] = cells;
  const begun = operateLineConnectExample(example, {
    kind: "begin",
    cell: start!,
  });
  const traced =
    rest.length === 0
      ? begun
      : operateLineConnectExample(begun, {
          kind: "trace",
          steps: rest.map((to, index) => ({
            from: cells[index]!,
            to,
            horizontalFirst: true,
          })),
        });
  return operateLineConnectExample(traced, { kind: "end" });
}

function strokeAll(
  example: LineConnectExampleBoard,
  strokes: readonly LineConnectHowToPlayStroke[],
): LineConnectExampleBoard {
  return strokes.reduce(stroke, example);
}

function findHintCell(example: LineConnectExampleBoard): number | null {
  return findLineConnectExampleHint(example)?.cell ?? null;
}

describe("findLineConnectExampleHint", () => {
  test.each([
    [
      "つなぐルール",
      connectRuleExample,
      [[4, 5]],
      [5, null],
      { lines: [[0, 3, 4, 5]], bastings: 0 },
    ],
    [
      "全部埋めるルール",
      coverageRuleExamples.uncovered,
      [[0], [3], [4], [1], [2], [5]],
      [0, 3, 4, 1, 2, 5, null],
      {
        lines: [
          [0, 3, 4, 1, 2, 5],
          [6, 7, 8],
        ],
        bastings: 0,
      },
    ],
    [
      "交わらないルール",
      crossingRuleExample,
      [
        [5, 8],
        [8, 7],
        [7, 6],
      ],
      [8, 7, 6, null],
      {
        lines: [
          [2, 5, 8, 7, 6],
          [0, 1, 4, 3],
        ],
        bastings: 0,
      },
    ],
    [
      "線を引く操作",
      drawOperationExample,
      [[1], [4], [4, 1]],
      [1, 4, 1, null],
      { lines: [[0, 1]], bastings: 0 },
    ],
    [
      "つなぐ操作",
      joinOperationExample,
      [[4]],
      [4, null],
      { lines: [[0, 3, 4, 5]], bastings: 0 },
    ],
    [
      "途中から変える操作",
      redrawOperationExample,
      [
        [1, 4],
        [4, 5],
      ],
      [4, 5, null],
      { lines: [[0, 1, 4, 5]], bastings: 0 },
    ],
    [
      "ほかの線を選ぶ操作",
      pressLineOperationExample,
      [[4], [1, 4]],
      [4, 4, null],
      { lines: [[1, 4]], bastings: 0 },
    ],
    [
      "下書きの線を引く操作",
      bastingExamples.draw,
      [
        [1, 4],
        [4, 3],
      ],
      [4, 3, null],
      { lines: [], bastings: 1 },
    ],
    [
      "下書きの線を線にする操作",
      bastingExamples.join,
      [[4], [5]],
      [4, 5, null],
      { lines: [[0, 3, 4, 1, 2, 5]], bastings: 0 },
    ],
    [
      "下書きの線を消す操作",
      bastingExamples.remove,
      [[4], [4]],
      [4, 4, null],
      { lines: [[6, 7, 8]], bastings: 0 },
    ],
  ])(
    "%sの例で、手がかりどおりに進めると、最後に消えて、見せたい姿になること",
    (_, definition, strokes, expectedCells, expectedEnd) => {
      const initial = createLineConnectExampleBoard(definition);
      const examples = [
        initial,
        ...strokes.map((_stroke, index) =>
          strokeAll(initial, strokes.slice(0, index + 1)),
        ),
      ];
      const { lines, bastings } = examples.at(-1)!.session.puzzleState;

      expect(examples.map(findHintCell)).toEqual(expectedCells);
      expect({
        lines: lines.flat().filter((path) => path.length > 0),
        bastings: bastings.length,
      }).toEqual(expectedEnd);
    },
  );

  test("なぞって通る手がかりは、なぞり始めるマスも示すこと", () => {
    const hint = findLineConnectExampleHint(
      createLineConnectExampleBoard(crossingRuleExample),
    );

    expect(hint).toEqual({ cell: 8, traceFrom: 5 });
  });

  test("弾かれた後に線の先端を押し直すと、手がかりを戻すこと", () => {
    const blocked = stroke(
      createLineConnectExampleBoard(connectRuleExample),
      [4, 7],
    );
    const reselected = stroke(blocked, [4]);

    expect(findHintCell(blocked)).toBeNull();
    expect(findHintCell(reselected)).toBe(5);
  });

  test("1回のなぞりで先まで進んでも、進んだ所の次を示すこと", () => {
    const example = stroke(
      createLineConnectExampleBoard(coverageRuleExamples.uncovered),
      [0, 3, 4],
    );

    expect(findHintCell(example)).toBe(1);
  });

  test("手がかりの手に要る端とは別の所を選んだら、選び直す所を示すこと", () => {
    const example = stroke(
      createLineConnectExampleBoard(connectRuleExample),
      [0],
    );

    expect(findHintCell(example)).toBe(4);
  });

  test("押すだけでは進まない手がかりは、なぞるまで進めないこと", () => {
    const example = stroke(
      createLineConnectExampleBoard(drawOperationExample),
      [0],
    );

    expect(findLineConnectExampleHint(example)).toEqual({
      cell: 1,
      traceFrom: 0,
    });
  });

  test("通れない丸へ進もうとしたら、次の操作まで消すこと", () => {
    const blocked = stroke(
      createLineConnectExampleBoard(connectRuleExample),
      [4, 7],
    );

    expect(findHintCell(blocked)).toBeNull();
  });

  test("最初の姿に戻したら、最初の手がかりを示すこと", () => {
    const example = strokeAll(
      createLineConnectExampleBoard(bastingExamples.draw),
      [[1, 4, 3], [4]],
    );

    expect(findHintCell(example)).toBe(4);
    expect(isLineConnectExampleChanged(example)).toBe(false);
  });
});

describe("listLineConnectExampleCandidates", () => {
  test("線の先の隣の丸だけを、本番の判定で通れるかに分けること", () => {
    const candidates = listLineConnectExampleCandidates(
      createLineConnectExampleBoard(connectRuleExample),
    );

    expect(candidates).toEqual([
      { cell: 5, verdict: "allowed" },
      { cell: 7, verdict: "disallowed" },
    ]);
  });
});

describe("触った後の listLineConnectExampleCandidates", () => {
  test.each([
    ["通れない丸", 7],
    ["線の始まりの丸", 0],
  ])(
    "%sを押して選び直しても、引きかけの線の先から求め続けること",
    (_, cell) => {
      const initial = createLineConnectExampleBoard(connectRuleExample);

      const candidates = listLineConnectExampleCandidates(
        stroke(initial, [cell]),
      );

      expect(candidates).toEqual(listLineConnectExampleCandidates(initial));
    },
  );
});

describe("例の盤面でする、遊び方の文のとおりの操作", () => {
  function draw(
    strokes: readonly LineConnectHowToPlayStroke[],
  ): LineConnectExampleBoard {
    return createLineConnectExampleBoard({
      ...drawOperationExample,
      strokes,
      hints: [],
    });
  }

  function listThreads({ session }: LineConnectExampleBoard) {
    const { lines, bastings } = session.puzzleState;
    return {
      lines: lines.flat().filter((path) => path.length > 0),
      bastings,
    };
  }

  test("線の先端から丸まで戻ると、線が消えること", () => {
    const erased = stroke(draw([[0, 1, 4]]), [4, 1, 0]);

    expect(listThreads(erased).lines).toEqual([]);
  });

  test("つなぎ終えた線を途中から丸まで戻ると、その丸の側だけが消えること", () => {
    const erased = stroke(draw([[0, 1, 2, 5]]), [1, 0]);

    expect(listThreads(erased).lines).toEqual([[5, 2]]);
  });

  test("横切っても、なぞっている間に来た道を戻ると、切れた線が元に戻ること", () => {
    const begun = operateLineConnectExample(
      createLineConnectExampleBoard(crossingRuleExample),
      { kind: "begin", cell: 5 },
    );
    const crossed = operateLineConnectExample(begun, {
      kind: "trace",
      steps: [{ from: 5, to: 4, horizontalFirst: true }],
    });
    const returned = operateLineConnectExample(crossed, {
      kind: "trace",
      steps: [{ from: 4, to: 5, horizontalFirst: true }],
    });

    expect(
      [crossed, returned].map(listLineConnectExampleConnectedLines),
    ).toEqual([[], [1]]);
  });

  test.each([
    ["線", [[0, 1]]],
    ["下書きの線", [[1, 2]]],
  ])(
    "%sを選んでいる間は、離れた空いたマスを押しても選べず、なぞると下書きの線を引けること",
    (_, strokes) => {
      const before = draw(strokes);
      const pressed = stroke(before, [7]);
      const traced = stroke(before, [3, 4, 7]);

      expect(pressed.lastNotice).toMatchObject({
        change: "blocked",
        reason: "not-adjacent",
      });
      expect(pressed.session.puzzleState.selectedCell).toBe(
        before.session.puzzleState.selectedCell,
      );
      expect(listThreads(traced).bastings).toContainEqual([3, 4, 7]);
    },
  );

  test.each([
    ["端に入って離す", [3, 4], [[0, 3, 4, 1, 2]], []],
    ["端から沿ってなぞって離す", [3, 4, 1], [[0, 3, 4, 1, 2]], []],
    ["端から入って途中で外れる", [3, 4, 7], [[0, 3, 4, 7]], [[1, 2]]],
  ])(
    "下書きの線の%sと、言葉のとおりの姿になること",
    (_, cells, lines, bastings) => {
      const joined = stroke(
        createLineConnectExampleBoard(bastingExamples.join),
        cells,
      );

      expect(listThreads(joined)).toEqual({ lines, bastings });
    },
  );

  test("下書きの線の途中を線で横切ると、そこで切れること", () => {
    const crossed = stroke(draw([[2, 1, 4, 7]]), [0, 1]);

    expect(listThreads(crossed)).toEqual({
      lines: [[0, 1]],
      bastings: [[4, 7]],
    });
  });

  test("ほかの線を押すと、切らずに選び、なぞると横切ること", () => {
    const initial = createLineConnectExampleBoard(pressLineOperationExample);
    const pressed = stroke(initial, [4]);
    const crossed = stroke(pressed, [1, 4]);

    expect(pressed.session.puzzleState.selectedCell).toBe(4);
    expect(
      [pressed, crossed].map(listLineConnectExampleConnectedLines),
    ).toEqual([[1], []]);
  });
});

describe("例の姿", () => {
  test("全部埋めるルールの例は、埋まった形と、2マス空いた形の対であること", () => {
    const covered = createLineConnectExampleBoard(coverageRuleExamples.covered);
    const uncovered = createLineConnectExampleBoard(
      coverageRuleExamples.uncovered,
    );

    expect(covered.session.status).toBe("cleared");
    expect(uncovered.session.status).toBe("playing");
    expect(countLineConnectExampleLeftoverCells(uncovered)).toBe(2);
  });

  test("交わらないルールの例で横切ると、つながっていた線が切れること", () => {
    const initial = createLineConnectExampleBoard(crossingRuleExample);
    const crossed = stroke(initial, [5, 4, 7, 6]);

    expect(
      [initial, crossed].map(listLineConnectExampleConnectedLines),
    ).toEqual([[1], [0]]);
  });
});
