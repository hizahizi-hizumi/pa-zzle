import type {
  FleetPuzzleMarks,
  FleetPuzzlePlacedMark,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzlePress,
  paintFleetPuzzleStroke,
} from "@/games/fleet-puzzle/puzzle/transitions";
import {
  type FleetPuzzleExampleRule,
  findFleetPuzzleExampleHint,
  findFleetPuzzleExampleOtherViolation,
  findFleetPuzzleSelectMarkHint,
  isFleetPuzzleExampleMoveDone,
  judgeFleetPuzzleExample,
  listFleetPuzzleExampleViolations,
  toFleetPuzzleTrace,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/example-board";
import {
  apartExamples,
  blankBoard,
  clueExamples,
  eraseExamples,
  extendExamples,
  type FleetPuzzleHowToPlayExample,
  fleetExamples,
  formingExample,
  givenExamples,
  lineExamples,
  parseFleetPuzzleFigure,
  straightExamples,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";

function press(
  example: FleetPuzzleHowToPlayExample,
  cellIndices: readonly number[],
  mark: FleetPuzzlePlacedMark = "ship",
): FleetPuzzleMarks {
  const { board, marks } = parseFleetPuzzleFigure(example);
  return cellIndices.reduce<FleetPuzzleMarks>(
    (current, cellIndex) =>
      paintFleetPuzzleStroke(
        board,
        current,
        createFleetPuzzlePress(cellIndex, mark),
      ),
    marks,
  );
}

const rulePairs = [
  ["clue", clueExamples],
  ["fleet", fleetExamples],
  ["straight", straightExamples],
  ["apart", apartExamples],
] as const satisfies readonly (readonly [
  FleetPuzzleExampleRule,
  readonly FleetPuzzleHowToPlayExample[],
])[];

describe("judgeFleetPuzzleExample", () => {
  test.each(rulePairs)(
    "%s の対は、できる形とできない形で始まること",
    (rule, pair) => {
      const verdicts = pair.map((example) =>
        judgeFleetPuzzleExample(parseFleetPuzzleFigure(example), rule),
      );

      expect(verdicts).toEqual(["allowed", "disallowed"]);
    },
  );

  test.each(rulePairs)(
    "%s のできる形は、手がかりの所を押すと、そのルールだけに反すること",
    (rule, [example]) => {
      const { board } = parseFleetPuzzleFigure(example);
      const state = { board, marks: press(example, example.move.cellIndices) };

      const verdict = judgeFleetPuzzleExample(state, rule);
      const other = findFleetPuzzleExampleOtherViolation(state, {
        rule,
        clueBandShown: "clueBandShown" in example,
      });

      expect(verdict).toBe("disallowed");
      expect(other).toBeNull();
    },
  );

  test.each(rulePairs)(
    "%s は、船が1つも無い間は途中とすること",
    (rule, [example]) => {
      const { board, marks } = parseFleetPuzzleFigure(example);

      const verdict = judgeFleetPuzzleExample(
        { board, marks: marks.map(() => null) },
        rule,
      );

      expect(verdict).toBe("incomplete");
    },
  );
});

describe("findFleetPuzzleExampleOtherViolation", () => {
  test("見えている1マスの船の隣に置いた船を、曲がった船ではなくくっついた船とし、見せない数字の違反は言わないこと", () => {
    const { board } = parseFleetPuzzleFigure(givenExamples.single);
    const marks = press(givenExamples.single, [5]);

    const violation = findFleetPuzzleExampleOtherViolation(
      { board, marks },
      { clueBandShown: false },
    );

    expect(violation).toBe("touching");
  });
});

describe("listFleetPuzzleExampleViolations", () => {
  const quietExamples = [
    ["船の左端から続ける例", givenExamples.leftEnd, [4]],
    ["船の右端から続ける例", givenExamples.rightEnd, [4]],
    ["船の途中から続ける例", givenExamples.middle, [3, 5]],
    ["船の形が決まる例", formingExample, [1]],
  ] as const;

  test.each(quietExamples)(
    "%s は、手がかりどおりに置いても違反しないこと",
    (_, example, cellIndices) => {
      const { board } = parseFleetPuzzleFigure(example);
      const marks = press(example, cellIndices);

      const violations = listFleetPuzzleExampleViolations({ board, marks });

      expect(violations).toEqual([]);
    },
  );
});

describe("findFleetPuzzleExampleHint", () => {
  test("押す所が2つある例では、1つ置くと次の所へ移り、両方置くと消えること", () => {
    const example = givenExamples.middle;
    const hints = [[], [3], [3, 5]].map((cellIndices) =>
      findFleetPuzzleExampleHint(example, press(example, cellIndices), null),
    );

    expect(hints).toEqual([
      { type: "press", cellIndices: [3] },
      { type: "press", cellIndices: [5] },
      null,
    ]);
  });

  test("手がかりと違う所に置くと消え、元の形に戻ると出ること", () => {
    const [example] = clueExamples;
    const elsewhere = findFleetPuzzleExampleHint(
      example,
      press(example, [2]),
      null,
    );
    const returned = findFleetPuzzleExampleHint(
      example,
      press(example, [2, 2]),
      null,
    );

    expect(elsewhere).toBeNull();
    expect(returned).toEqual(example.move);
  });

  const traceExamples = [
    ["「船」でなぞる例", extendExamples.ship, "ship", "ship"],
    ["「海」でなぞる例", extendExamples.water, "water", "water"],
    ["続いた船を消す例", eraseExamples.ship, "ship", null],
    ["続いた海を消す例", eraseExamples.water, "water", null],
  ] as const;

  test.each(traceExamples)(
    "%s は、手がかりどおりになぞると3マスがそろって手を終えた姿になり、手がかりが消えること",
    (_, example, mark, expected) => {
      const { board, marks } = parseFleetPuzzleFigure(example);
      const { cellIndices } = example.move;
      const traced = paintFleetPuzzleStroke(
        board,
        marks,
        toFleetPuzzleTrace(cellIndices, mark),
      );
      const tracedMarks = cellIndices.map((cellIndex) => traced[cellIndex]);
      const hintBefore = findFleetPuzzleExampleHint(example, marks, null);
      const done = isFleetPuzzleExampleMoveDone(example, traced);
      const hintAfter = findFleetPuzzleExampleHint(example, traced, null);

      expect(tracedMarks).toEqual([expected, expected, expected]);
      expect(hintBefore).toEqual(example.move);
      expect(hintAfter).toBeNull();
      expect(done).toBe(true);
    },
  );

  test("なぞる例で押しただけなら、まだなぞる所を示すこと", () => {
    const example = extendExamples.ship;

    const hint = findFleetPuzzleExampleHint(example, press(example, [3]), null);

    expect(hint).toEqual(example.move);
  });

  test("合っていない数字を押して弾かれた後は、示さないこと", () => {
    const [, example] = lineExamples;
    const { marks } = parseFleetPuzzleFigure(example);

    const hint = findFleetPuzzleExampleHint(example, marks, {
      id: 1,
      type: "line-rejected",
      line: example.move.line,
    });

    expect(hint).toBeNull();
  });
});

describe("findFleetPuzzleSelectMarkHint", () => {
  const { marks } = parseFleetPuzzleFigure(blankBoard);
  const withShip = marks.with(3, "ship");
  const cases = [
    ["置く前は、船を置くマス", marks, "ship", { type: "press", cellIndex: 3 }],
    [
      "置く前に海を選んでいれば、「船」",
      marks,
      "water",
      { type: "select", mark: "ship" },
    ],
    [
      "船を置いたら、「海」",
      withShip,
      "ship",
      { type: "select", mark: "water" },
    ],
    [
      "海を選んだら、海を置くマス",
      withShip,
      "water",
      { type: "press", cellIndex: 4 },
    ],
  ] as const;

  test.each(cases)("%s を示すこと", (_, current, selectedMark, expected) => {
    const hint = findFleetPuzzleSelectMarkHint(current, selectedMark);

    expect(hint).toEqual(expected);
  });

  test("船と海を置き終えたら、何も示さないこと", () => {
    const hint = findFleetPuzzleSelectMarkHint(
      withShip.with(4, "water"),
      "water",
    );

    expect(hint).toBeNull();
  });
});
