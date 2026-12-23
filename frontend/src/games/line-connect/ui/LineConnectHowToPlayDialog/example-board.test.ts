import {
  countLineConnectExampleLeftoverCells,
  createLineConnectExampleBoard,
  findLineConnectExampleHintCell,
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

describe("findLineConnectExampleHintCell", () => {
  test.each([
    [
      "全部埋めるルール",
      coverageRuleExamples.uncovered,
      [[0], [3], [4], [1], [2], [5]],
      [0, 3, 4, 1, 2, 5, null],
    ],
    ["交わらないルール", crossingRuleExample, [[1, 4], [7]], [4, 7, null]],
    ["線を引く操作", drawOperationExample, [[1], [4], [4, 1]], [1, 4, 1, null]],
    ["つなぐ操作", joinOperationExample, [[4]], [4, null]],
    [
      "途中から変える操作",
      redrawOperationExample,
      [[1], [4], [5]],
      [1, 4, 5, null],
    ],
    ["しつけ糸を線にする操作", bastingExamples.join, [[4], [5]], [4, 5, null]],
    ["しつけ糸を消す操作", bastingExamples.remove, [[4], [4]], [4, 4, null]],
  ] as const)(
    "%sの例で、手がかりどおりに進めると、次の所へ移って最後に消えること",
    (_, definition, strokes, expected) => {
      const initial = createLineConnectExampleBoard(definition);

      const cells = [
        initial,
        ...strokes.map((_stroke, index) =>
          strokeAll(initial, strokes.slice(0, index + 1)),
        ),
      ].map(findLineConnectExampleHintCell);

      expect(cells).toEqual(expected);
    },
  );

  test("1回のなぞりで先まで進んでも、進んだ所の次を示すこと", () => {
    const example = stroke(
      createLineConnectExampleBoard(coverageRuleExamples.uncovered),
      [0, 3, 4],
    );

    expect(findLineConnectExampleHintCell(example)).toBe(1);
  });

  test("手がかりの手に要る端とは別の所を選んだら、選び直す所を示すこと", () => {
    const example = stroke(
      createLineConnectExampleBoard(joinOperationExample),
      [6],
    );

    expect(findLineConnectExampleHintCell(example)).toBe(3);
  });

  test("押すだけでは進まない手がかりは、なぞるまで進めないこと", () => {
    const example = stroke(
      createLineConnectExampleBoard(crossingRuleExample),
      [4],
    );

    expect(findLineConnectExampleHintCell(example)).toBe(4);
  });

  test("通れない丸へ進もうとしたら、次の操作まで消すこと", () => {
    const blocked = stroke(
      createLineConnectExampleBoard(connectRuleExample),
      [4, 7],
    );

    expect(findLineConnectExampleHintCell(blocked)).toBeNull();
  });

  test("最初の姿に戻したら、最初の手がかりを示すこと", () => {
    const example = strokeAll(
      createLineConnectExampleBoard(bastingExamples.draw),
      [[1, 4, 3], [4]],
    );

    expect(findLineConnectExampleHintCell(example)).toBe(1);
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
