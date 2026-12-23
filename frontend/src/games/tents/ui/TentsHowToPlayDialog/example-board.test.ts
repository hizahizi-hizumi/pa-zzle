import type { TentsPlacement } from "@/games/tents/puzzle/board";
import { isTentsSolved } from "@/games/tents/puzzle/rules";
import {
  createTentsExampleState,
  findSharedTentPartner,
  findTentsExampleHint,
  hasTentsExampleDelayedMarkAppeared,
  judgeTentsExample,
  placeTentsExampleCell,
  sweepTentsExampleGrass,
} from "@/games/tents/ui/TentsHowToPlayDialog/example-board";
import {
  countExamples,
  pairExamples,
  redTreeExamples,
  sharedTentCell,
  sharedTentExamples,
  spacingExamples,
  sweepExample,
  type TentsRuleExample,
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

describe("judgeTentsExample", () => {
  const initialCases = [
    ["木の隣に1つ張った例", pairExamples[0], ["allowed", null, null]],
    ["斜めにも張った例", pairExamples[1], ["disallowed", "treeless", null]],
    ["下の木にもう1つある例", sharedTentExamples[0], ["allowed", null, null]],
    ["左の木にもう1つある例", sharedTentExamples[1], ["allowed", null, null]],
    ["離して張った例", spacingExamples[0], ["allowed", null, null]],
    [
      "くっつけて張った例",
      spacingExamples[1],
      ["disallowed", "touching", null],
    ],
    ["数字どおりの例", countExamples[0], ["allowed", null, null]],
    ["数字より多い例", countExamples[1], ["disallowed", "over", null]],
    ["張る所が無い例", redTreeExamples[0], ["disallowed", "blocked", null]],
    [
      "テントが足りない例",
      redTreeExamples[1],
      ["disallowed", "unpairable", null],
    ],
  ] as const;

  test.each(initialCases)(
    "%s の最初の姿は、教える決まりだけで判定が決まること",
    (_, example, expected) => {
      const judgement = judge(example);

      expect(judgement).toEqual(expected);
    },
  );

  const changedCases = [
    [
      "木の反対の隣にも張ると、同じ木に2つで組にならないこと",
      pairExamples[0],
      [[5, "tent"]],
      ["disallowed", "same-tree", null],
    ],
    [
      "テントを外すと、途中になること",
      pairExamples[0],
      [[3, "grass"]],
      ["incomplete", null, null],
    ],
    [
      "斜めのテントを外すと、組になること",
      pairExamples[1],
      [[0, "grass"]],
      ["allowed", null, null],
    ],
    [
      "2本の木の隣のテントだけを残すと、途中になること",
      sharedTentExamples[0],
      [[8, "grass"]],
      ["incomplete", null, null],
    ],
    [
      "どの木も組になった後に張ると、赤くならなくてもテントが余ること",
      sharedTentExamples[0],
      [[0, "tent"]],
      ["disallowed", "extra-tent", null],
    ],
    [
      "斜めの隣に張ると、くっつくこと",
      spacingExamples[0],
      [[3, "tent"]],
      ["disallowed", "touching", null],
    ],
    [
      "くっついたテントを外すと、離れること",
      spacingExamples[1],
      [[3, "grass"]],
      ["allowed", null, null],
    ],
    [
      "数字より多く張ると、多すぎること",
      countExamples[0],
      [[2, "tent"]],
      ["disallowed", "over", null],
    ],
    [
      "多いテントを外すと、まだ足りない行があるので途中になること",
      countExamples[1],
      [[2, "grass"]],
      ["incomplete", null, null],
    ],
    [
      "草を空き地に戻すと、張る所ができること",
      redTreeExamples[0],
      [[1, null]],
      ["allowed", null, null],
    ],
    [
      "余るテントを足りない木の隣へ移すと、どの木も組になること",
      redTreeExamples[1],
      [
        [2, "grass"],
        [5, "tent"],
      ],
      ["allowed", null, null],
    ],
    [
      "別の決まりを破ると、教える決まりの判定と分けて言うこと",
      countExamples[0],
      [
        [6, "grass"],
        [4, "tent"],
      ],
      ["disallowed", "over", "touching"],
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
  const example = redTreeExamples[1];
  const initial = createTentsExampleState(example);

  test("手がかりどおりに進めると、次の手に移り、終えると消えること", () => {
    const grown = placeTentsExampleCell(initial, 2, "grass");
    const moved = placeTentsExampleCell(grown, 5, "tent");

    const hints = [initial, grown, moved].map((state) =>
      findTentsExampleHint(example, state),
    );

    expect(hints).toEqual([
      { type: "press", cellIndex: 2 },
      { type: "press", cellIndex: 5 },
      null,
    ]);
  });

  test("手がかりと違う手を打つと消えること", () => {
    const state = placeTentsExampleCell(initial, 4, "grass");

    const hint = findTentsExampleHint(example, state);

    expect(hint).toBeNull();
  });
});

describe("hasTentsExampleDelayedMarkAppeared", () => {
  test("外の数字を出さない例では、見えない数字の変わり目を待たないこと", () => {
    const example = pairExamples[0];
    const before = placeTentsExampleCell(
      createTentsExampleState(example),
      3,
      "grass",
    );

    const appeared = hasTentsExampleDelayedMarkAppeared(
      example,
      before,
      createTentsExampleState(example),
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
