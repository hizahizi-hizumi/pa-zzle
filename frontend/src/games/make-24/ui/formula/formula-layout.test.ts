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
  findNearestFormulaCaret,
  getFormulaRowCapacityEm,
  listFormulaGlyphs,
} from "@/games/make-24/ui/formula/formula-layout";

const SMALLEST_PANEL_WIDTH_PX = 351;
const SMALLEST_FONT_SIZE_PX = 26;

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
    listFormulaGlyphs(
      formula,
      countMissingMake24FormulaCloses(formula.tokens),
      null,
    ),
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
  test("どう入れて消しても、iPhone 6 の幅の1行に 26px 以上で収まること", () => {
    const capacities = listWanderingFormulas(50_000).map(getCapacity);

    expect(
      SMALLEST_PANEL_WIDTH_PX / Math.max(...capacities),
    ).toBeGreaterThanOrEqual(SMALLEST_FONT_SIZE_PX);
  });

  test("2けたの数4つを順につなぐ間に、字の大きさが2回しか変わらないこと", () => {
    const tokens = twoDigitNumbers
      .flatMap((number) => [number, plus])
      .slice(0, -1);
    const capacities = tokens.map((_, index) =>
      getCapacity({ tokens: tokens.slice(0, index + 1), caret: index + 1 }),
    );

    expect(new Set(capacities).size).toBe(3);
  });

  test("4つの数をつないだ後は、かっこを2組足しても字の大きさを変えないこと", () => {
    const tokens = twoDigitNumbers
      .flatMap((number) => [number, plus])
      .slice(0, -1);
    const parentheses: Make24FormulaToken[] = [
      { kind: "open" },
      { kind: "open" },
      { kind: "close" },
      { kind: "close" },
    ];

    expect(getCapacity({ tokens: [...tokens, ...parentheses], caret: 0 })).toBe(
      getCapacity({ tokens, caret: 0 }),
    );
  });
});

describe("listFormulaGlyphs", () => {
  test("記号の無い所で並んだ数の間だけを空けること", () => {
    const [first, second, third] = twoDigitNumbers;
    if (!first || !second || !third) {
      throw new Error("数が足りません");
    }

    const glyphs = listFormulaGlyphs(
      { tokens: [first, second, plus, third], caret: 0 },
      0,
      null,
    );

    expect(glyphs.map(({ gapBeforeEm }) => gapBeforeEm > 0)).toEqual([
      false,
      true,
      false,
      false,
    ]);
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
