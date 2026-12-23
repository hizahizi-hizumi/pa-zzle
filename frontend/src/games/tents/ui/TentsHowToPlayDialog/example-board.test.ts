import type { TentsPlacement } from "@/games/tents/puzzle/board";
import { isTentsSolved } from "@/games/tents/puzzle/rules";
import { getNextTentsPlacement } from "@/games/tents/puzzle/transitions";
import {
  createTentsExampleState,
  findSharedTentPartner,
  findTentsExampleHint,
  hasTentsExampleDelayedMarkAppeared,
  isTentsExampleSolved,
  judgeTentsExample,
  placeTentsExampleCell,
  sweepTentsExampleGrass,
} from "@/games/tents/ui/TentsHowToPlayDialog/example-board";
import {
  blockedTreeExample,
  countExamples,
  pairExamples,
  sharedTentCell,
  sharedTentExamples,
  spacingExamples,
  sweepExample,
  type TentsFigureState,
  type TentsRuleExample,
  unpairedTreeExample,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";

function judge(
  example: TentsRuleExample,
  changes: readonly (readonly [number, TentsPlacement])[] = [],
) {
  const state = changes.reduce(
    (current, [cellIndex, placement]) =>
      placeTentsExampleCell(current, cellIndex, placement),
    createTentsExampleState(example),
  );
  const { verdict, ruleProblem, otherProblem } = judgeTentsExample(
    example,
    state,
    example.rule,
  );
  return [verdict, ruleProblem, otherProblem];
}

/** 例に書いた手がかりを、先頭から `count` 個だけ押す。 */
function playHints(example: TentsRuleExample, count: number): TentsFigureState {
  return example.hints.slice(0, count).reduce((state, hint) => {
    if (hint.type === "sweep") {
      return sweepTentsExampleGrass(state, hint.cellIndices);
    }
    const placement = getNextTentsPlacement(
      state.placements[hint.cellIndex] ?? null,
      "forward",
    );
    return placeTentsExampleCell(state, hint.cellIndex, placement);
  }, createTentsExampleState(example));
}

describe("judgeTentsExample", () => {
  const initialCases = [
    ["まだ張っていない木の例", pairExamples[0], ["incomplete", null, null]],
    ["斜めにも張った例", pairExamples[1], ["disallowed", "treeless", null]],
    ["下の木にもう1つある例", sharedTentExamples[0], ["allowed", null, null]],
    ["左の木にもう1つある例", sharedTentExamples[1], ["allowed", null, null]],
    ["1つだけ張った例", spacingExamples[0], ["incomplete", null, null]],
    [
      "くっつけて張った例",
      spacingExamples[1],
      ["disallowed", "touching", null],
    ],
    ["あと1つで数字どおりの例", countExamples[0], ["incomplete", null, null]],
    ["数字より多い例", countExamples[1], ["disallowed", "over", null]],
    [
      "テントの足りない木の例",
      unpairedTreeExample,
      ["disallowed", "unpairable", null],
    ],
    ["ふさがった木の例", blockedTreeExample, ["disallowed", "blocked", null]],
  ] as const;

  test.each(initialCases)(
    "%s の最初の姿は、教える決まりだけで判定が決まること",
    (_, example, expected) => {
      const judgement = judge(example);

      expect(judgement).toEqual(expected);
    },
  );

  const hintCases = [
    ["まだ張っていない木の例", pairExamples[0], [["allowed", null, null]]],
    ["斜めにも張った例", pairExamples[1], [["allowed", null, null]]],
    [
      "下の木にもう1つある例",
      sharedTentExamples[0],
      [
        ["incomplete", null, null],
        ["allowed", null, null],
      ],
    ],
    [
      "左の木にもう1つある例",
      sharedTentExamples[1],
      [
        ["incomplete", null, null],
        ["allowed", null, null],
      ],
    ],
    ["1つだけ張った例", spacingExamples[0], [["allowed", null, null]]],
    [
      "くっつけて張った例",
      spacingExamples[1],
      [
        ["incomplete", null, null],
        ["allowed", null, null],
      ],
    ],
    ["あと1つで数字どおりの例", countExamples[0], [["allowed", null, null]]],
    [
      "数字より多い例",
      countExamples[1],
      [
        ["incomplete", null, null],
        ["allowed", null, null],
      ],
    ],
    [
      "テントの足りない木の例",
      unpairedTreeExample,
      [
        ["incomplete", null, null],
        ["allowed", null, null],
      ],
    ],
    ["ふさがった木の例", blockedTreeExample, [["allowed", null, null]]],
  ] as const;

  test.each(hintCases)(
    "%s は、手がかりどおりに押していくと、別の決まりを破らずに判定が替わること",
    (_, example, expected) => {
      const judgements = expected.map((_judgement, order) =>
        judgeTentsExample(example, playHints(example, order + 1), example.rule),
      );

      expect(judgements).toEqual(
        expected.map(([verdict, ruleProblem, otherProblem]) => ({
          verdict,
          ruleProblem,
          otherProblem,
        })),
      );
      expect(
        findTentsExampleHint(example, playHints(example, expected.length)),
      ).toBeNull();
    },
  );

  const changedCases = [
    [
      "1本の木に2つ張ると、組にならないこと",
      pairExamples[0],
      [
        [3, "tent"],
        [5, "tent"],
      ],
      ["disallowed", "same-tree", null],
    ],
    [
      "どの木も組になった後にもう1つ張ると、盤面に赤い所が無いので途中とすること",
      sharedTentExamples[0],
      [[0, "tent"]],
      ["incomplete", null, null],
    ],
    [
      "テントの足りない木の隣へ先に張ると、赤い所が無くなって途中になること",
      unpairedTreeExample,
      [[11, "tent"]],
      ["incomplete", null, null],
    ],
    [
      "教える決まりを破ったわけと、別の決まりを破ったわけを分けること",
      pairExamples[1],
      [[8, "tent"]],
      ["disallowed", "treeless", "touching"],
    ],
  ] as const;

  test.each(changedCases)("%s", (_, example, changes, expected) => {
    const judgement = judge(example, changes);

    expect(judgement).toEqual(expected);
  });
});

describe("findSharedTentPartner", () => {
  test("もう1つのテントがどちらの木にあるかで、組になる木が替わること", () => {
    const partners = sharedTentExamples.map((example) =>
      findSharedTentPartner(createTentsExampleState(example), sharedTentCell),
    );

    expect(partners).toEqual(["left", "below"]);
  });

  test("組にならない木が残っている間は、決めないこと", () => {
    const state = placeTentsExampleCell(
      createTentsExampleState(sharedTentExamples[0]),
      8,
      "grass",
    );

    const partner = findSharedTentPartner(state, sharedTentCell);

    expect(partner).toBeNull();
  });
});

describe("findTentsExampleHint", () => {
  test("手がかりと違う手を打つと消えること", () => {
    const state = placeTentsExampleCell(
      createTentsExampleState(unpairedTreeExample),
      6,
      "grass",
    );

    const hint = findTentsExampleHint(unpairedTreeExample, state);

    expect(hint).toBeNull();
  });
});

describe("isTentsExampleSolved", () => {
  test("外の数字を出す例だけ、手がかりどおりに押し終えたときに完成すること", () => {
    const solved = [
      countExamples[0],
      countExamples[1],
      unpairedTreeExample,
    ].map((example) =>
      [example.hints.length - 1, example.hints.length].map((count) =>
        isTentsExampleSolved(example, playHints(example, count)),
      ),
    );

    expect(solved).toEqual([
      [false, true],
      [false, true],
      [false, false],
    ]);
  });
});

describe("hasTentsExampleDelayedMarkAppeared", () => {
  test("外の数字を出さない例では、見えない数字の変わり目を待たないこと", () => {
    const example = pairExamples[0];
    const before = createTentsExampleState(example);

    const appeared = hasTentsExampleDelayedMarkAppeared(
      example,
      before,
      placeTentsExampleCell(before, 3, "tent"),
    );

    expect(appeared).toBe(false);
  });

  test("0 の行と列は薄くしないので、多すぎる所から数字どおりに戻るのを待たないこと", () => {
    const example = countExamples[0];
    const initial = createTentsExampleState(example);

    const appeared = hasTentsExampleDelayedMarkAppeared(
      example,
      placeTentsExampleCell(initial, 8, "tent"),
      placeTentsExampleCell(initial, 8, "grass"),
    );

    expect(appeared).toBe(false);
  });
});

describe("sweepExample", () => {
  test("手がかりどおりになぞると、テントを残して空き地だけが草になること", () => {
    const state = createTentsExampleState(sweepExample);
    const hint = findTentsExampleHint(sweepExample, state);

    const swept = sweepTentsExampleGrass(
      state,
      hint?.type === "sweep" ? hint.cellIndices : [],
    );

    expect(swept.placements.slice(4, 8)).toEqual([
      "grass",
      "grass",
      "tent",
      "grass",
    ]);
    expect(isTentsSolved(swept.board, swept.placements)).toBe(true);
  });
});
