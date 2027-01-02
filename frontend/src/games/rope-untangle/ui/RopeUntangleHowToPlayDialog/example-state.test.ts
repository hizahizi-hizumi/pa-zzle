import {
  createExampleState,
  dropExampleEnd,
  findExampleHint,
  isExampleChanged,
  judgeExampleEnds,
  pressExampleHole,
  type RopeUntangleExampleState,
  releaseExampleSelection,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/example-state";
import {
  carryOperationExample,
  coverRuleExample,
  pinRuleExample,
  pressOperationExample,
  type RopeUntangleHowToPlayExample,
  topRuleExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";

function pressHoles(
  example: RopeUntangleHowToPlayExample,
  ...holes: readonly number[]
): RopeUntangleExampleState {
  return holes.reduce(
    (state, hole, noticeId) => pressExampleHole(example, state, hole, noticeId),
    createExampleState(example),
  );
}

function listMovableHoles(state: RopeUntangleExampleState): number[] {
  return [...judgeExampleEnds(state)].flatMap(([hole, verdict]) =>
    verdict === "allowed" ? [hole] : [],
  );
}

test.each([
  ["上のロープをどける例", coverRuleExample, [0, 4], [0, 1, 2, 7]],
  ["上に乗る例", topRuleExample, [1, 2, 7, 9], [3, 9]],
  ["留めてある端の例", pinRuleExample, [1], [0, 5, 7]],
] as const)(
  "%sが、動かせる端を、手がかりのとおりに操作した後の盤で判定し直すこと",
  (_, example, expectedStart, expectedEnd) => {
    const { hint } = example;
    const holes = hint.gesture === "press" ? hint.holes : [];

    const movableHoles = [
      pressHoles(example),
      pressHoles(example, ...holes),
    ].map(listMovableHoles);

    expect(movableHoles).toEqual([expectedStart, expectedEnd]);
  },
);

describe("手がかり", () => {
  test.each([
    ["触る前は、始めの穴を指すこと", [], 2],
    ["そのとおりに押すと、次の穴を指すこと", [2], 4],
    ["端を選ぶと、行き先の穴を指すこと", [2, 4], 1],
    ["最後まで押すと、消えること", [2, 4, 1], null],
    ["ほかの端を選ぶと、消えること", [0], null],
    ["ほかの端の選びを外すと、始めの穴を指すこと", [0, 0], 2],
    ["手がかりに無い動かせない端を押すと、消えること", [7], null],
    [
      "手がかりの動かせない端をもう一度押しても、次の穴を指したままにすること",
      [2, 2],
      4,
    ],
    ["弾かれた後に選び直すと、また出ること", [7, 2], 4],
    ["ほかの穴へ動かした端を始めの穴へ戻すと、また出ること", [0, 1, 1, 0], 2],
  ] as const)("%s", (_, holes, expectedHole) => {
    const state = pressHoles(coverRuleExample, ...holes);

    const hint = findExampleHint(coverRuleExample, state);

    expect(hint).toEqual(
      expectedHole === null ? null : { type: "press", hole: expectedHole },
    );
  });

  test("手がかりから外れて全部ほどけたら、手がかりも端の判定も出さないこと", () => {
    const state = pressHoles(coverRuleExample, 2, 4, 1, 2, 6);

    const shown = {
      cleared: state.play.session.status,
      hint: findExampleHint(coverRuleExample, state),
      verdictCount: judgeExampleEnds(state).size,
    };

    expect(shown).toEqual({ cleared: "cleared", hint: null, verdictCount: 0 });
  });
});

describe("手がかりの端を選んだ後", () => {
  const selected = pressHoles(pressOperationExample, 8);

  test.each([
    [
      "選びを解く",
      () => releaseExampleSelection(pressOperationExample, selected),
    ],
    [
      "同じ端をもう一度押す",
      () => pressExampleHole(pressOperationExample, selected, 8, 1),
    ],
    [
      "その端を運んで、穴の無い所で離す",
      () => dropExampleEnd(pressOperationExample, selected, 8, null, 1),
    ],
  ] as const)("%sと、始めの姿と手がかりに戻ること", (_, release) => {
    const released = release();

    expect(isExampleChanged(selected)).toBe(true);
    expect(isExampleChanged(released)).toBe(false);
    expect(findExampleHint(pressOperationExample, released)).toEqual({
      type: "press",
      hole: 8,
    });
  });
});

describe("端を運ぶ例", () => {
  const start = createExampleState(carryOperationExample);

  test.each([
    ["空いた穴", 4, true, false],
    ["ふさがった穴", 7, false, false],
    ["穴の無い所", null, false, true],
  ] as const)(
    "%sで離すと、盤が変わるかと手がかりを残すかが、離した所で決まること",
    (_, toHole, expectedMoved, expectedHinted) => {
      const state = dropExampleEnd(carryOperationExample, start, 5, toHole, 0);

      const moved = state.play.session !== start.play.session;
      const hinted = findExampleHint(carryOperationExample, state) !== null;

      expect([moved, hinted]).toEqual([expectedMoved, expectedHinted]);
    },
  );

  test("ふさがった穴で離した後に、穴の無い所で離すと、手がかりをまた出すこと", () => {
    const refused = dropExampleEnd(carryOperationExample, start, 5, 7, 0);
    const released = dropExampleEnd(carryOperationExample, refused, 5, null, 1);

    const hint = findExampleHint(carryOperationExample, released);

    expect(hint?.type).toBe("carry");
  });
});
