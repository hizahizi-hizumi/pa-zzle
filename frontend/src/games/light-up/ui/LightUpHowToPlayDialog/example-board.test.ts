import { findLightUpRuleViolations } from "@/games/light-up/puzzle/rules";
import {
  createLightUpExampleBoard,
  findLightUpExampleHintCell,
  hasLightUpExampleDelayedMarkAppeared,
  judgeLightUpExample,
  type LightUpExampleRule,
  listLightUpExampleOtherViolations,
  tapLightUpExampleCell,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import {
  clueExamples,
  conflictExamples,
  coverageExamples,
  type LightUpHowToPlayBoard,
  lightingExample,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

function pressHint(figure: LightUpHowToPlayBoard) {
  const example = createLightUpExampleBoard(figure);
  const hintCell = findLightUpExampleHintCell(figure, example);
  if (hintCell === null) {
    throw new Error("例に押す所の手がかりがありません");
  }
  return tapLightUpExampleCell(example, hintCell, "forward").example;
}

const ruleExamples = [
  ["coverage", coverageExamples],
  ["conflict", conflictExamples],
  ["clue", clueExamples],
] as const satisfies readonly (readonly [
  LightUpExampleRule,
  readonly LightUpHowToPlayBoard[],
])[];

/** できる形とできない形の、押す前と手がかりを押した後の判定。暗い床は違反ではないので、全部照らすの崩れた姿は途中になる。 */
const expectedVerdicts = {
  coverage: [
    ["allowed", "incomplete"],
    ["incomplete", "allowed"],
  ],
  conflict: [
    ["allowed", "disallowed"],
    ["disallowed", "allowed"],
  ],
  clue: [
    ["allowed", "disallowed"],
    ["disallowed", "allowed"],
  ],
} as const;

describe("ルールの例", () => {
  test.each(ruleExamples)(
    "%s の例の対が、押す前と手がかりを押した後で、本番の判定どおりに替わること",
    (rule, figures) => {
      const verdicts = figures.map((figure) => [
        judgeLightUpExample(createLightUpExampleBoard(figure), rule),
        judgeLightUpExample(pressHint(figure), rule),
      ]);

      expect(verdicts).toEqual(expectedVerdicts[rule]);
    },
  );

  test.each(ruleExamples)(
    "%s の例は、最初も手がかりを押した後も、ほかのルールで赤くならないこと",
    (rule, figures) => {
      const violations = figures.flatMap((figure) => [
        ...listLightUpExampleOtherViolations(
          createLightUpExampleBoard(figure),
          rule,
        ),
        ...listLightUpExampleOtherViolations(pressHint(figure), rule),
      ]);

      expect(violations).toEqual([]);
    },
  );
});

describe("光の届き方の例", () => {
  test("手がかりの床に電球を置いても、照らし合う電球と多すぎる数字が出ないこと", () => {
    const { board, placements } = pressHint(lightingExample);

    const violations = findLightUpRuleViolations(board, placements);

    expect(violations).toEqual({
      conflictingBulbIndices: [],
      overfilledClueIndices: [],
    });
  });
});

describe("listLightUpExampleOtherViolations", () => {
  test("ルールを渡さない例では、照らし合う電球も多すぎる数字も挙げること", () => {
    const example = createLightUpExampleBoard({ rows: [".*.", "*1.", "..."] });

    const violations = listLightUpExampleOtherViolations(
      tapLightUpExampleCell(example, 0, "forward").example,
    );

    expect(violations).toEqual(["conflict", "clue"]);
  });
});

describe("judgeLightUpExample", () => {
  test("数字の柱に接する電球がまだ足りない間は、数字のルールを途中とすること", () => {
    const example = createLightUpExampleBoard({ rows: ["...", ".2.", "..."] });

    const verdict = judgeLightUpExample(
      tapLightUpExampleCell(example, 1, "forward").example,
      "clue",
    );

    expect(verdict).toBe("incomplete");
  });
});

describe("findLightUpExampleHintCell", () => {
  const figure = coverageExamples[1];

  test("最初の姿では、押す所のマスを返すこと", () => {
    const hint = findLightUpExampleHintCell(
      figure,
      createLightUpExampleBoard(figure),
    );

    expect(hint).toBe(figure.pressedCell);
  });

  test("押して変わった後は、手がかりを出さないこと", () => {
    const hint = findLightUpExampleHintCell(figure, pressHint(figure));

    expect(hint).toBeNull();
  });

  test("押し続けて最初の姿に戻ったら、また手がかりを出すこと", () => {
    const pressed = pressHint(figure);
    const marked = tapLightUpExampleCell(
      pressed,
      figure.pressedCell,
      "forward",
    );
    const emptied = tapLightUpExampleCell(
      marked.example,
      figure.pressedCell,
      "forward",
    );

    const hint = findLightUpExampleHintCell(figure, emptied.example);

    expect(hint).toBe(figure.pressedCell);
  });
});

describe("hasLightUpExampleDelayedMarkAppeared", () => {
  test("置いた電球がその場で照らし合うと、盤面はすぐ赤くするので待たないこと", () => {
    const figure = conflictExamples[0];
    const before = createLightUpExampleBoard(figure);

    const appeared = hasLightUpExampleDelayedMarkAppeared(
      before,
      pressHint(figure),
    );

    expect(appeared).toBe(false);
  });

  test("置いた電球で数字が多すぎになると、あった数字の赤を待つこと", () => {
    const figure = clueExamples[0];
    const before = createLightUpExampleBoard(figure);

    const appeared = hasLightUpExampleDelayedMarkAppeared(
      before,
      pressHint(figure),
    );

    expect(appeared).toBe(true);
  });

  test("数字がちょうどになったら、薄くなるのを待つこと", () => {
    const figure = clueExamples[1];
    const before = createLightUpExampleBoard(figure);

    const appeared = hasLightUpExampleDelayedMarkAppeared(
      before,
      pressHint(figure),
    );

    expect(appeared).toBe(true);
  });

  test("印が消えるだけのときは、待たないこと", () => {
    const figure = conflictExamples[1];
    const before = createLightUpExampleBoard(figure);
    const after = pressHint(figure);

    const appeared = hasLightUpExampleDelayedMarkAppeared(before, after);

    expect(appeared).toBe(false);
  });
});
