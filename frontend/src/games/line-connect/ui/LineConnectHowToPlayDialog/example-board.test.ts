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
      [[1, 4], [7]],
      [4, 7, null],
      { lines: [[1, 4, 7]], bastings: 0 },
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
      [[1], [4], [5]],
      [1, 4, 5, null],
      { lines: [[0, 1, 4, 5]], bastings: 0 },
    ],
    [
      "ほかの線を選ぶ操作",
      pressLineOperationExample,
      [[4]],
      [4, null],
      { lines: [[3, 4, 5]], bastings: 0 },
    ],
    [
      "しつけ糸を引く操作",
      bastingExamples.draw,
      [[1], [4], [3]],
      [1, 4, 3, null],
      { lines: [], bastings: 1 },
    ],
    [
      "しつけ糸を線にする操作",
      bastingExamples.join,
      [[4], [5]],
      [4, 5, null],
      { lines: [[0, 3, 4, 1, 2, 5]], bastings: 0 },
    ],
    [
      "しつけ糸を消す操作",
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

    expect(hint).toEqual({ cell: 4, traceFrom: 1 });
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
      createLineConnectExampleBoard(joinOperationExample),
      [6],
    );

    expect(findHintCell(example)).toBe(3);
  });

  test("押すだけでは進まない手がかりは、なぞるまで進めないこと", () => {
    const example = stroke(
      createLineConnectExampleBoard(crossingRuleExample),
      [4],
    );

    expect(findHintCell(example)).toBe(4);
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

    expect(findHintCell(example)).toBe(1);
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
    const crossed = stroke(initial, [1, 4, 7]);

    expect(
      [initial, crossed].map(listLineConnectExampleConnectedLines),
    ).toEqual([[1], [0]]);
  });
});
