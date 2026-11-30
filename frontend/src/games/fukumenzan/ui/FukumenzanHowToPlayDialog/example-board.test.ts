import {
  isFukumenzanSolved,
  listFukumenzanLeadingZeroLetters,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import {
  placeFukumenzanDigit,
  returnFukumenzanDigit,
  toggleFukumenzanCross,
} from "@/games/fukumenzan/puzzle/transitions";
import type { FukumenzanSelection } from "@/games/fukumenzan/ui/board/use-fukumenzan-input";
import {
  createExamplePuzzleState,
  describeCarrySum,
  describeOtherRuleMark,
  describeRuleReason,
  type FukumenzanExampleInput,
  findExampleHint,
  findExampleStep,
  getExampleLetterIndex,
  isExampleChanged,
  judgeExample,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-board";
import {
  carryTwoProblem,
  carryTwoRuleExample,
  crossedCardPlaceOperationExample,
  crossOperationExample,
  crossShownOperationExample,
  differentLetterRuleExample,
  type FukumenzanHowToPlayExample,
  goalSteps,
  howToPlayProblem,
  leadingZeroRuleExamples,
  miscalculationLineRuleExample,
  moveOperationExample,
  placeOperationExample,
  replaceOperationExample,
  returnOperationExample,
  sameLetterRuleExample,
  sumRuleExamples,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";

const D = getExampleLetterIndex(howToPlayProblem, "D");
const U = getExampleLetterIndex(howToPlayProblem, "U");
const R = getExampleLetterIndex(howToPlayProblem, "R");
const M = getExampleLetterIndex(howToPlayProblem, "M");
const E = getExampleLetterIndex(howToPlayProblem, "E");

const touchableExamples: Readonly<Record<string, FukumenzanHowToPlayExample>> =
  {
    sameLetterRuleExample,
    differentLetterRuleExample,
    leadingZeroAllowed: leadingZeroRuleExamples[0],
    leadingZeroDisallowed: leadingZeroRuleExamples[1],
    sumAllowed: sumRuleExamples[0],
    sumDisallowed: sumRuleExamples[1],
    carryTwoRuleExample,
    miscalculationLineRuleExample,
    placeOperationExample,
    replaceOperationExample,
    moveOperationExample,
    crossOperationExample,
    crossShownOperationExample,
    crossedCardPlaceOperationExample,
    returnOperationExample,
  };

function idle(
  selection: FukumenzanSelection = null,
  notesMode = false,
): FukumenzanExampleInput {
  return { selection, drag: null, notesMode };
}

function dragging(
  digit: FukumenzanDigit,
  fromLetter: number | null,
): FukumenzanExampleInput {
  return {
    selection: null,
    drag: { digit, fromLetter, x: 0, y: 0, overLetter: null },
    notesMode: false,
  };
}

function selectLetter(letter: number): FukumenzanSelection {
  return { kind: "letter", letter };
}

function selectCard(digit: FukumenzanDigit): FukumenzanSelection {
  return { kind: "card", digit };
}

describe("遊び方の式", () => {
  test("ゴールの盤面の手順を打ち終えると本番の判定で解けていること", () => {
    const solved = goalSteps.reduce(
      (state, { letter, digit }) =>
        placeFukumenzanDigit(
          state,
          getExampleLetterIndex(howToPlayProblem, letter),
          digit,
        ),
      createExamplePuzzleState({ placed: {} }),
    );

    expect(isFukumenzanSolved(howToPlayProblem, solved)).toBe(true);
  });
});

describe("例で見せる札", () => {
  test.each(Object.entries(touchableExamples))(
    "%s は、例の手に要る札と、最初から文字に入っていて戻りうる札を見せること",
    (_, example) => {
      const moveDigits = example.moves.flatMap((move) =>
        [move.from, "to" in move ? move.to : null].flatMap((target) =>
          target?.kind === "card" ? [target.digit] : [],
        ),
      );
      const placedDigits =
        example.moves.length === 0 ? [] : Object.values(example.placed);

      expect(example.shownDigits).toEqual(
        expect.arrayContaining([...moveDigits, ...placedDigits]),
      );
    },
  );

  test("札を入れ替える例で、文字から押し出されて戻る札を見せること", () => {
    const replaced = placeFukumenzanDigit(
      createExamplePuzzleState(replaceOperationExample),
      D,
      8,
    );
    const returned = [5, 6, 7, 8, 9].filter(
      (digit) => !replaced.placedDigits.includes(digit as FukumenzanDigit),
    );

    expect(replaceOperationExample.shownDigits).toEqual(
      expect.arrayContaining(returned),
    );
  });
});

describe("findExampleHint", () => {
  describe("札を入れる手の場合", () => {
    const initial = createExamplePuzzleState(placeOperationExample);

    test("触る前は札を示すこと", () => {
      expect(findExampleHint(placeOperationExample, initial, idle())).toEqual({
        kind: "card",
        digit: 8,
      });
    });

    test("札を選ぶと文字を示すこと", () => {
      expect(
        findExampleHint(placeOperationExample, initial, idle(selectCard(8))),
      ).toEqual({ kind: "letter", letter: "D" });
    });

    test("ほかの札を選ぶと手がかりを消すこと", () => {
      expect(
        findExampleHint(placeOperationExample, initial, idle(selectCard(5))),
      ).toBeNull();
    });

    test("D を先に押して選ぶと、入れる札の 8 を示すこと", () => {
      expect(
        findExampleHint(placeOperationExample, initial, idle(selectLetter(D))),
      ).toEqual({ kind: "card", digit: 8 });
    });

    test("ほかの文字を選ぶと手がかりを消すこと", () => {
      expect(
        findExampleHint(placeOperationExample, initial, idle(selectLetter(E))),
      ).toBeNull();
    });

    test("文字を押して札を押す順で入れても手がかりを消すこと", () => {
      expect(
        findExampleHint(
          placeOperationExample,
          placeFukumenzanDigit(initial, D, 8),
          idle(),
        ),
      ).toBeNull();
    });

    test("札を運び始めると、元の札の手がかりを消して落とし先の文字を示すこと", () => {
      expect(
        findExampleHint(placeOperationExample, initial, dragging(8, null)),
      ).toEqual({ kind: "letter", letter: "D" });
    });

    test("ほかの札を運ぶと手がかりを消すこと", () => {
      expect(
        findExampleHint(placeOperationExample, initial, dragging(5, null)),
      ).toBeNull();
    });
  });

  describe("札を入れ替える手の場合", () => {
    const initial = createExamplePuzzleState(replaceOperationExample);

    test("8 を運んでいる間は 8 の手がかりを消して落とし先の D を示すこと", () => {
      expect([
        findExampleHint(replaceOperationExample, initial, idle()),
        findExampleHint(replaceOperationExample, initial, dragging(8, null)),
      ]).toEqual([
        { kind: "card", digit: 8 },
        { kind: "letter", letter: "D" },
      ]);
    });
  });

  describe("文字から文字へ移す手の場合", () => {
    const initial = createExamplePuzzleState(moveOperationExample);

    test("触る前は U を示し、U を押して選ぶと移す先の D を示すこと", () => {
      expect([
        findExampleHint(moveOperationExample, initial, idle()),
        findExampleHint(moveOperationExample, initial, idle(selectLetter(U))),
      ]).toEqual([
        { kind: "letter", letter: "U" },
        { kind: "letter", letter: "D" },
      ]);
    });

    test("U から運び始めても移す先の D を示すこと", () => {
      expect(
        findExampleHint(moveOperationExample, initial, dragging(8, U)),
      ).toEqual({ kind: "letter", letter: "D" });
    });

    test("移し終えると手がかりを消すこと", () => {
      expect(
        findExampleHint(
          moveOperationExample,
          placeFukumenzanDigit(initial, D, 8),
          idle(),
        ),
      ).toBeNull();
    });
  });

  describe("違う文字のルールの例の場合", () => {
    const initial = createExamplePuzzleState(differentLetterRuleExample);
    const moved = placeFukumenzanDigit(initial, E, 8);

    test("打ち終えた手の数を数え、手の道から外れたら数えないこと", () => {
      expect(
        [initial, moved, placeFukumenzanDigit(initial, E, 9)].map((state) =>
          findExampleStep(differentLetterRuleExample, state, idle()),
        ),
      ).toEqual([0, 1, null]);
    });
  });

  describe("選んでから選ぶのをやめる例の場合", () => {
    const initial = createExamplePuzzleState(crossShownOperationExample);

    test("触る前は U を示し、U を選ぶと2つ目の手としてもう一度 U を示すこと", () => {
      expect([
        findExampleHint(crossShownOperationExample, initial, idle()),
        findExampleHint(
          crossShownOperationExample,
          initial,
          idle(selectLetter(U)),
        ),
      ]).toEqual([
        { kind: "letter", letter: "U" },
        { kind: "letter", letter: "U" },
      ]);
    });

    test("U を選んでいる間を1つ目の手を打った後と数えること", () => {
      expect([
        findExampleStep(crossShownOperationExample, initial, idle()),
        findExampleStep(
          crossShownOperationExample,
          initial,
          idle(selectLetter(U)),
        ),
      ]).toEqual([0, 1]);
    });

    test("ほかの文字を選んだら手がかりを消すこと", () => {
      expect(
        findExampleHint(
          crossShownOperationExample,
          initial,
          idle(selectLetter(D)),
        ),
      ).toBeNull();
    });
  });

  describe("メモをオンにして × を付け外しする例の場合", () => {
    const initial = createExamplePuzzleState(crossOperationExample);
    const crossed = toggleFukumenzanCross(initial, U, 5);

    test("触る前はメモの切り替えを示し、オンにすると U を示すこと", () => {
      expect([
        findExampleHint(crossOperationExample, initial, idle()),
        findExampleHint(crossOperationExample, initial, idle(null, true)),
      ]).toEqual([{ kind: "notes" }, { kind: "letter", letter: "U" }]);
    });

    test("メモがオンのまま U を選ぶと 5 を示し、× を付けた後も選んでいる間は示し続けること", () => {
      expect([
        findExampleHint(
          crossOperationExample,
          initial,
          idle(selectLetter(U), true),
        ),
        findExampleHint(
          crossOperationExample,
          crossed,
          idle(selectLetter(U), true),
        ),
      ]).toEqual([
        { kind: "card", digit: 5 },
        { kind: "card", digit: 5 },
      ]);
    });

    test("メモがオンのまま 5 を先に選ぶと U を示すこと", () => {
      expect(
        findExampleHint(
          crossOperationExample,
          initial,
          idle(selectCard(5), true),
        ),
      ).toEqual({ kind: "letter", letter: "U" });
    });

    test("メモがオフのまま U を選んでも、札でなくメモの切り替えを示すこと", () => {
      expect(
        findExampleHint(crossOperationExample, initial, idle(selectLetter(U))),
      ).toEqual({ kind: "notes" });
    });

    test("× を付けて選びを解くと手がかりを消すこと", () => {
      expect(
        findExampleHint(crossOperationExample, crossed, idle(null, true)),
      ).toBeNull();
    });
  });

  describe("× を付けた札を入れる例の場合", () => {
    const initial = createExamplePuzzleState(crossedCardPlaceOperationExample);

    test("触る前は U を示し、U を選ぶと × の付いた 8 を示し、入れたら手がかりを消すこと", () => {
      expect([
        findExampleHint(crossedCardPlaceOperationExample, initial, idle()),
        findExampleHint(
          crossedCardPlaceOperationExample,
          initial,
          idle(selectLetter(U)),
        ),
        findExampleHint(
          crossedCardPlaceOperationExample,
          placeFukumenzanDigit(initial, U, 8),
          idle(),
        ),
      ]).toEqual([
        { kind: "letter", letter: "U" },
        { kind: "card", digit: 8 },
        null,
      ]);
    });
  });

  describe("列へ戻す手の場合", () => {
    const initial = createExamplePuzzleState(returnOperationExample);

    test("D を選ぶと空いた場所の札を示し、D から運び始めても示すこと", () => {
      expect([
        findExampleHint(returnOperationExample, initial, idle(selectLetter(D))),
        findExampleHint(returnOperationExample, initial, dragging(8, D)),
      ]).toEqual([
        { kind: "card", digit: 8 },
        { kind: "card", digit: 8 },
      ]);
    });
  });

  test("できない形の例には手がかりを付けないこと", () => {
    const example = leadingZeroRuleExamples[1];

    expect(
      findExampleHint(example, createExamplePuzzleState(example), idle()),
    ).toBeNull();
  });
});

describe("isExampleChanged", () => {
  test("札を入れて戻すと触る前と同じ姿と見ること", () => {
    const initial = createExamplePuzzleState(placeOperationExample);
    const back = returnFukumenzanDigit(placeFukumenzanDigit(initial, D, 8), D);

    expect(isExampleChanged(placeOperationExample, back)).toBe(false);
  });
});

describe("judgeExample", () => {
  describe("先頭の0のルールの場合", () => {
    const [allowed, disallowed] = leadingZeroRuleExamples;
    const initial = createExamplePuzzleState(allowed);

    test("できる形の例は、先頭の文字 M と D が 0 でなく埋まっているのでできると判定すること", () => {
      expect(judgeExample("leading-zero", initial)).toBe("allowed");
    });

    test("できる形の例で手がかりの手（D に 0）を打つと、本番の知らせと同じくできないと判定すること", () => {
      const state = placeFukumenzanDigit(initial, D, 0);

      expect(listFukumenzanLeadingZeroLetters(howToPlayProblem, state)).toEqual(
        [D],
      );
      expect(judgeExample("leading-zero", state)).toBe("disallowed");
    });

    test("先頭の文字 D の札を戻すと途中と判定すること", () => {
      expect(
        judgeExample("leading-zero", returnFukumenzanDigit(initial, D)),
      ).toBe("incomplete");
    });

    test("できない形の例は、できる形の例で手がかりの手を打った後と同じ形であること", () => {
      expect(createExamplePuzzleState(disallowed)).toEqual(
        placeFukumenzanDigit(initial, D, 0),
      );
    });
  });

  describe("足し算のルールの場合", () => {
    const [allowed, disallowed] = sumRuleExamples;
    const initial = createExamplePuzzleState(allowed);

    test("合う形の例は、一の位と十の位が埋まって合うので合うと判定すること", () => {
      expect(judgeExample("sum", initial)).toBe("allowed");
    });

    test("合う形の例で手がかりの手（R に 7）を打つと、本番の知らせと同じく十の位が合わないと判定すること", () => {
      const state = placeFukumenzanDigit(initial, R, 7);

      expect(
        listFukumenzanMiscalculatedColumns(howToPlayProblem, state),
      ).toEqual([1]);
      expect(judgeExample("sum", state)).toBe("disallowed");
    });

    test("十の位の R の札を戻すと途中と判定すること", () => {
      expect(judgeExample("sum", returnFukumenzanDigit(initial, R))).toBe(
        "incomplete",
      );
    });

    test("十の位まで合っても、本番が百の位から左に計算違いの印を付けたら合わないと判定すること", () => {
      const state = placeFukumenzanDigit(initial, M, 5);

      expect(
        listFukumenzanMiscalculatedColumns(howToPlayProblem, state),
      ).toEqual([2, 3]);
      expect(judgeExample("sum", state)).toBe("disallowed");
    });

    test("合わない形の例は、合う形の例で手がかりの手を打った後と同じ形であること", () => {
      expect(createExamplePuzzleState(disallowed)).toEqual(
        placeFukumenzanDigit(initial, R, 7),
      );
    });
  });

  test("できる形の例は、触る前も手がかりの手を打った後も本番の判定で解けていないこと", () => {
    const leadingZero = createExamplePuzzleState(leadingZeroRuleExamples[0]);
    const sum = createExamplePuzzleState(sumRuleExamples[0]);
    const states = [
      leadingZero,
      placeFukumenzanDigit(leadingZero, D, 0),
      sum,
      placeFukumenzanDigit(sum, R, 7),
    ];

    expect(
      states.some((state) => isFukumenzanSolved(howToPlayProblem, state)),
    ).toBe(false);
  });
});

describe("describeRuleReason", () => {
  test("先頭の0のルールでできないと判定したら、いちばん左が0と言うこと", () => {
    expect(
      describeRuleReason(
        "leading-zero",
        createExamplePuzzleState(leadingZeroRuleExamples[1]),
      ),
    ).toBe("いちばん左が0");
  });

  test("足し算のルールで合わないと判定したら、線が出た桁を言うこと", () => {
    expect(
      describeRuleReason("sum", createExamplePuzzleState(sumRuleExamples[1])),
    ).toBe("十の位が合わない");
  });

  test("線が2つの桁に出たら、線の出た桁を左から全部言うこと", () => {
    const state = placeFukumenzanDigit(
      createExamplePuzzleState(sumRuleExamples[0]),
      M,
      7,
    );

    expect(listFukumenzanMiscalculatedColumns(howToPlayProblem, state)).toEqual(
      [2, 3],
    );
    expect(describeRuleReason("sum", state)).toBe("千・百の位が合わない");
  });

  test("できると判定した形には何も返さないこと", () => {
    expect(
      describeRuleReason(
        "leading-zero",
        createExamplePuzzleState(leadingZeroRuleExamples[0]),
      ),
    ).toBeUndefined();
  });
});

describe("線の例", () => {
  const initial = createExamplePuzzleState(miscalculationLineRuleExample);

  test("触る前は十の位が合わないが、一の位が空いているので本番が線を引かないこと", () => {
    expect(
      listFukumenzanMiscalculatedColumns(howToPlayProblem, initial),
    ).toEqual([]);
  });

  test("手がかりの手（U に 0）を打つと、本番が十の位に線を引くこと", () => {
    expect(
      listFukumenzanMiscalculatedColumns(
        howToPlayProblem,
        placeFukumenzanDigit(initial, U, 0),
      ),
    ).toEqual([1]);
  });
});

describe("describeCarrySum", () => {
  const initial = createExamplePuzzleState(carryTwoRuleExample);
  const F = getExampleLetterIndex(carryTwoProblem, "F");
  const J = getExampleLetterIndex(carryTwoProblem, "J");

  test.each([
    ["触る前", initial, "一の位は 8+9+8=25 で2繰り上がる"],
    [
      "F に 1",
      placeFukumenzanDigit(initial, F, 1),
      "十の位も 1+8+8+2=19 で合って解けた",
    ],
    [
      "F に 2",
      placeFukumenzanDigit(initial, F, 2),
      "十の位は 2+8+8+2=20 で合わない",
    ],
  ] as const)("%s の盤面では、その桁の足し算を言うこと", (_, state, text) => {
    expect(describeCarrySum(state, carryTwoProblem)).toBe(text);
  });

  test("一の位が空けば何も言わないこと", () => {
    expect(
      describeCarrySum(returnFukumenzanDigit(initial, J), carryTwoProblem),
    ).toBeUndefined();
  });
});

describe("繰り上がりが2になる例", () => {
  const initial = createExamplePuzzleState(carryTwoRuleExample);
  const F = getExampleLetterIndex(carryTwoProblem, "F");

  test("触る前は一の位が合い、線が出ないこと", () => {
    expect(
      listFukumenzanMiscalculatedColumns(carryTwoProblem, initial),
    ).toEqual([]);
  });

  test("手がかりの手（F に 1）を打つと、十の位が2の繰り上がりで合って解けること", () => {
    const state = placeFukumenzanDigit(initial, F, 1);

    expect(listFukumenzanMiscalculatedColumns(carryTwoProblem, state)).toEqual(
      [],
    );
    expect(isFukumenzanSolved(carryTwoProblem, state)).toBe(true);
  });

  test("F に 1 でない札を入れると、本番が線を引くこと", () => {
    expect(
      listFukumenzanMiscalculatedColumns(
        carryTwoProblem,
        placeFukumenzanDigit(initial, F, 2),
      ).length,
    ).toBeGreaterThan(0);
  });
});

describe("describeOtherRuleMark", () => {
  test("先頭の0の例で計算違いの印が出たら、足し算の印のわけを返すこと", () => {
    const state = placeFukumenzanDigit(
      createExamplePuzzleState(sumRuleExamples[1]),
      M,
      1,
    );

    expect(describeOtherRuleMark("leading-zero", state)).toBe(
      "足し算の合わない桁に赤い線が出ています",
    );
  });

  test("足し算の例で先頭の0の印が出たら、先頭の0の印のわけを返すこと", () => {
    const state = placeFukumenzanDigit(
      createExamplePuzzleState(sumRuleExamples[0]),
      M,
      0,
    );

    expect(describeOtherRuleMark("sum", state)).toBe(
      "いちばん左の0が赤くなっています",
    );
  });

  test("ほかのルールの印が無ければ何も返さないこと", () => {
    expect(
      describeOtherRuleMark(
        "leading-zero",
        createExamplePuzzleState(leadingZeroRuleExamples[0]),
      ),
    ).toBeUndefined();
  });
});
