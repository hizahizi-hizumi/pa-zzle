import {
  deleteMake24FormulaToken,
  emptyMake24Formula,
  insertMake24FormulaToken,
  type Make24Formula,
  type Make24FormulaToken,
  moveMake24FormulaCaret,
} from "@/games/make-24/puzzle/formula";
import { countMissingMake24FormulaCloses } from "@/games/make-24/puzzle/formula-reading";
import {
  FORMULA_ROW_WIDTH_EM,
  findNearestFormulaCaret,
  getFormulaRowCapacityEm,
  getFormulaValueScale,
  listFlawedGlyphRanges,
  listFormulaGlyphs,
} from "@/games/make-24/ui/board/formula-layout";

const SMALLEST_PANEL_WIDTH_PX = 343;
const SMALLEST_FONT_SIZE_PX = 28;

const twoDigitNumbers = [10, 11, 12, 13].map(
  (value, cardIndex): Make24FormulaToken => ({
    kind: "number",
    cardIndex,
    value,
  }),
);
const plus: Make24FormulaToken = { kind: "operator", operator: "add" };
const insertableTokens: readonly Make24FormulaToken[] = [
  ...twoDigitNumbers,
  plus,
  { kind: "open" },
  { kind: "close" },
];

function getCapacity(formula: Make24Formula): number {
  return getFormulaRowCapacityEm(
    listFormulaGlyphs(formula, countMissingMake24FormulaCloses(formula), null),
  );
}

/** 決まった並びの乱数で、入れる・消す・動かすを繰り返す。 */
function listWanderingFormulas(stepCount: number): Make24Formula[] {
  let seed = 24;
  function pick(limit: number): number {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % limit;
  }

  let formula = emptyMake24Formula;
  return Array.from({ length: stepCount }, () => {
    const action = pick(12);
    if (action === 0) {
      formula = deleteMake24FormulaToken(formula);
    } else if (action < 5) {
      formula = moveMake24FormulaCaret(
        formula,
        pick(formula.tokens.length + 1),
      );
    } else {
      const token = insertableTokens[pick(insertableTokens.length)] ?? plus;
      const insertion = insertMake24FormulaToken(formula, token);
      formula = insertion.status === "inserted" ? insertion.formula : formula;
    }
    return formula;
  });
}

describe("getFormulaRowCapacityEm", () => {
  test("どう入れて消しても、iPhone 6 の幅の1行に 28px 以上で収まること", () => {
    const capacities = listWanderingFormulas(50_000).map(getCapacity);

    expect(
      SMALLEST_PANEL_WIDTH_PX / Math.max(...capacities),
    ).toBeGreaterThanOrEqual(SMALLEST_FONT_SIZE_PX);
  });

  const tokens = twoDigitNumbers
    .flatMap((number) => [number, plus])
    .slice(0, -1);
  const open: Make24FormulaToken = { kind: "open" };
  const close: Make24FormulaToken = { kind: "close" };

  test("2けたの数4つとかっこ2組の式を書く間、字の大きさを変えないこと", () => {
    const written = [open, open, ...tokens, close, close];
    const capacities = written.map((_, index) =>
      getCapacity({ tokens: written.slice(0, index + 1), caret: index + 1 }),
    );

    expect(new Set(capacities)).toEqual(new Set([FORMULA_ROW_WIDTH_EM]));
  });

  test("かっこが3組になると、字を縮めること", () => {
    const capacity = getCapacity({
      tokens: [open, open, open, ...tokens, close, close, close],
      caret: 0,
    });

    expect(capacity).toBeGreaterThan(FORMULA_ROW_WIDTH_EM);
  });
});

describe("getFormulaValueScale", () => {
  test.each([
    ["3けたの整数は、「= 24」と同じ大きさにすること", 145, 1, true],
    ["マイナスの4けたの整数は、縮めること", -1572, 1, false],
    ["分子が3けたの分数は、縮めないこと", 145, 12, true],
  ])("%s", (_, numerator, denominator, keepsSize) => {
    const scale = getFormulaValueScale({ numerator, denominator });

    expect(scale === 1).toBe(keepsSize);
  });
});

describe("listFormulaGlyphs", () => {
  test("記号の無い所で並んだ数の間を、ほかの字の間より広く空けること", () => {
    const [first, second, third] = twoDigitNumbers;
    if (!first || !second || !third) {
      throw new Error("数が足りません");
    }

    const glyphs = listFormulaGlyphs(
      { tokens: [first, second, plus, third], caret: 0 },
      0,
      null,
    );

    const [start = 0, betweenNumbers = 0, ...others] = glyphs.map(
      ({ gapBeforeEm }) => gapBeforeEm,
    );

    expect(start).toBe(0);
    expect(betweenNumbers).toBeGreaterThan(Math.max(...others));
  });

  test("打ちかけの数字を、入力位置に挟むこと", () => {
    const glyphs = listFormulaGlyphs(
      { tokens: [plus, plus], caret: 1 },
      0,
      "1",
    );

    expect(glyphs.map(({ tone }) => tone)).toEqual([
      "written",
      "pending",
      "written",
    ]);
  });
});

describe("listFlawedGlyphRanges", () => {
  const glyphs = listFormulaGlyphs(
    { tokens: [plus, plus, plus, plus, plus], caret: 0 },
    0,
    null,
  );

  test.each([
    ["続く字は1本にまとめる", [1, 2, 3], [{ start: 1, end: 4 }]],
    [
      "離れた字は別の線にする",
      [0, 3],
      [
        { start: 0, end: 1 },
        { start: 3, end: 4 },
      ],
    ],
    ["印の無い式には引かない", [], []],
  ])("%sこと", (_, flawedTokenIndexes, expected) => {
    const ranges = listFlawedGlyphRanges(glyphs, flawedTokenIndexes);

    expect(ranges).toEqual(expected);
  });
});

describe("findNearestFormulaCaret", () => {
  const rects = [
    { left: 10, right: 30 },
    { left: 30, right: 50 },
  ];

  test.each([
    [0, 0],
    [19, 0],
    [21, 1],
    [39, 1],
    [41, 2],
    [90, 2],
  ])("%d を押すと、いちばん近い入力位置 %d を選ぶこと", (x, caret) => {
    expect(findNearestFormulaCaret(rects, x)).toBe(caret);
  });
});
