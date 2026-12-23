import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import {
  canUndoMake24Tutorial,
  describeMake24TutorialHint,
  findMake24TutorialHint,
  getMake24TutorialProgressRatio,
  listMake24TutorialReachingCombinations,
  make24Tutorial,
  mustUndoMake24Tutorial,
} from "@/games/make-24/tutorial/tutorial";
import {
  finishTutorialIntro,
  getCurrentTutorialStep,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(make24Tutorial));
type Progress = typeof started;

function combine(
  progress: Progress,
  firstIndex: number,
  operator: Make24Combination["operator"],
  secondIndex: number,
): Progress {
  return performTutorialAction(make24Tutorial, progress, {
    type: "combine",
    combination: { firstIndex, operator, secondIndex },
  });
}

function undo(progress: Progress): Progress {
  return performTutorialAction(make24Tutorial, progress, { type: "undo" });
}

function isUndoable(progress: Progress): { can: boolean; must: boolean } {
  const situation = getTutorialSituation(make24Tutorial, progress);
  return {
    can: canUndoMake24Tutorial(situation, progress.boardState),
    must: mustUndoMake24Tutorial(situation, progress.boardState),
  };
}

function getMessage(progress: Progress) {
  return getTutorialMessage(make24Tutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

function listCombinations(cards: Make24Cards): Make24Combination[] {
  const indexes = cards.flatMap((card, index) => (card ? [index] : []));
  return indexes.flatMap((firstIndex) =>
    indexes
      .filter((secondIndex) => secondIndex !== firstIndex)
      .flatMap((secondIndex) =>
        make24Operators.map((operator) => ({
          firstIndex,
          operator,
          secondIndex,
        })),
      ),
  );
}

function performAll(progress: Progress): Progress[] {
  return listCombinations(progress.boardState.cards).map(
    ({ firstIndex, operator, secondIndex }) =>
      combine(progress, firstIndex, operator, secondIndex),
  );
}

/** 示した計算を終え、15ができた所。 */
const combined = combine(started, 2, "add", 1);
/** 待ったで、最初の4つの数へ戻った所。 */
const searching = undo(combined);
/** 4ができ、手を離した所。残りは1・7・4。 */
const freed = combine(searching, 3, "subtract", 2);
/** 6を先に作って手を離した所。残りは6・8・12。 */
const sixFirst = combine(searching, 1, "subtract", 0);
const sixMade = combine(freed, 1, "subtract", 0);
const solved = combine(sixMade, 0, "multiply", 2);

describe("make24Tutorial", () => {
  test("手順のとおりに進めて残りを解くと、ゴールの盤面と同じ24になること", () => {
    const { cards } = solved.boardState;

    expect(solved.phase).toBe("solved");
    expect(isMake24Solved(cards)).toBe(true);
    expect(cards).toEqual(make24Tutorial.goal().cards);
  });

  test("計算の仕方を教える手順では、示した手だけを受け付けること", () => {
    const accepted = performAll(started).filter(
      (progress) => progress !== started,
    );
    const undone = undo(started);

    expect(accepted).toEqual([combined]);
    expect(undone).toBe(started);
  });

  test("待ったを教える手順では、待っただけを受け付け、計算の前の盤面へ戻すこと", () => {
    const accepted = performAll(combined).filter(
      (progress) => progress !== combined,
    );

    expect(accepted).toEqual([]);
    expect(isUndoable(combined)).toEqual({ can: true, must: true });
    expect(searching.boardState).toEqual(started.boardState);
  });

  describe("24から考えて、使う数と記号を選ばせる手順の場合", () => {
    test("掛けて24になる4か6を作る手だけを、正しい手として先へ進めること", () => {
      const accepted = performAll(searching).filter(
        ({ violated }) => !violated,
      );

      const made = accepted.map(
        ({ boardState }) =>
          boardState.cards[boardState.moves[0]!.combination.secondIndex]?.value,
      );

      expect(accepted.every(({ stepIndex }) => stepIndex === 3)).toBe(true);
      expect(made).toEqual([
        { numerator: 6, denominator: 1 },
        { numerator: 4, denominator: 1 },
      ]);
    });

    test("選べる手が2通り以上あること", () => {
      const choices = listCombinations(searching.boardState.cards);

      expect(choices.length).toBeGreaterThan(1);
    });

    test("外れる手のどれでも、できた数を言い、待ったで手順の盤面へ戻せること", () => {
      const wrong = performAll(searching).filter(({ violated }) => violated);

      const undone = wrong.map((progress) => undo(progress).boardState);

      expect(wrong).toHaveLength(48 - 2);
      expect(wrong.every((progress) => isUndoable(progress).must)).toBe(true);
      expect(new Set(undone.map((state) => state.cards))).toEqual(
        new Set([searching.boardState.cards]),
      );
    });

    test.each([
      {
        name: "使う数の違う手",
        progress: combine(searching, 1, "add", 2),
        expected: {
          headline: "7+8は15になるので\n「待った」を押して戻します",
          detail: "まず12と8で4を作ります",
        },
      },
      {
        name: "4を作る手と順が逆の手",
        progress: combine(searching, 2, "subtract", 3),
        expected: {
          headline: "8−12は−4になるので\n「待った」を押して戻します",
          detail: "次は12・−・8の順に押します",
        },
      },
    ])("$name の後に、次にすることを言うこと", ({ progress, expected }) => {
      const message = getMessage(progress);

      expect(message).toEqual(expected);
    });
  });

  describe("手を離した場合", () => {
    test("手順を示さないこと", () => {
      const step = getCurrentTutorialStep(make24Tutorial, freed);

      expect(step).toBeNull();
      expect(freed.phase).toBe("playing");
    });

    test.each([
      {
        name: "4を先に作ると、残りの1と7から6",
        progress: freed,
        expected: [{ firstIndex: 1, operator: "subtract", secondIndex: 0 }],
      },
      {
        name: "6を先に作ると、残りの8と12から4か、6と8から2",
        progress: sixFirst,
        expected: [
          { firstIndex: 2, operator: "subtract", secondIndex: 0 },
          { firstIndex: 3, operator: "subtract", secondIndex: 2 },
        ],
      },
    ])("$name を自分で作らないと24へ届かないこと", ({ progress, expected }) => {
      const reaching = listMake24TutorialReachingCombinations(
        progress.boardState.cards,
      );

      expect(reaching).toEqual(expected);
    });

    test("外れた手でも、最後の1つになるまでは何も言わないこと", () => {
      const violated = performAll(freed).filter(
        (progress) => progress.violated,
      );

      expect(violated).toEqual([]);
    });

    test.each([
      { name: "4を先に作った", progress: freed },
      { name: "6を先に作った", progress: sixFirst },
    ])(
      "$name ときも、どの手を重ねても、待ったで手を離した所まで戻れること",
      ({ progress }) => {
        const afterTwo = performAll(progress)
          .flatMap(performAll)
          .filter(({ phase }) => phase === "playing");

        const undone = afterTwo.map((moved) => undo(undo(moved)));

        expect(afterTwo.length).toBeGreaterThan(0);
        expect(
          new Set(undone.map(({ boardState }) => boardState.cards)),
        ).toEqual(new Set([progress.boardState.cards]));
        expect(isUndoable(progress).can).toBe(false);
      },
    );

    test("最後の数が24でなければ、できた数と戻し方を言うこと", () => {
      const wrong = combine(sixMade, 0, "add", 2);

      const message = getMessage(wrong);

      expect(isUndoable(wrong).must).toBe(true);
      expect(message).toEqual({
        headline: "24ではなく10になったので\n「待った」を押して戻します",
        detail: "戻したら別の計算を試します",
      });
    });
  });
});

describe("findMake24TutorialHint", () => {
  function findHint(progress: Progress, selectedCardIndex: number | null) {
    return findMake24TutorialHint(
      getTutorialSituation(make24Tutorial, progress),
      progress.boardState,
      selectedCardIndex,
    );
  }

  test.each([
    {
      name: "4を作る手順で7を選んでいる場合",
      progress: searching,
      selected: 1,
      expected: { firstIndex: 1, operator: "subtract", secondIndex: 0 },
    },
    {
      name: "4を作る手順で8を選んでいる場合",
      progress: searching,
      selected: 2,
      expected: { firstIndex: 3, operator: "subtract", secondIndex: 2 },
    },
    {
      name: "6を先に作った後に8を選んでいる場合",
      progress: sixFirst,
      selected: 2,
      expected: { firstIndex: 3, operator: "subtract", secondIndex: 2 },
    },
    {
      name: "4と6を作り終えて4を選んでいる場合",
      progress: sixMade,
      selected: 2,
      expected: { firstIndex: 2, operator: "multiply", secondIndex: 0 },
    },
    {
      name: "24へ届かない盤面の場合",
      progress: combine(freed, 1, "add", 0),
      selected: null,
      expected: null,
    },
  ])(
    "$name に、4×6から外れない手だけを示すこと",
    ({ progress, selected, expected }) => {
      const hint = findHint(progress, selected);

      expect(hint).toEqual(expected);
    },
  );

  test("次に作る数を言うこと", () => {
    const message = describeMake24TutorialHint(
      freed.boardState.cards,
      findHint(freed, null),
    );

    expect(message.headline).toBe("7−1を計算して\n6を作ります");
  });

  test("示す手が無ければ、待ったで戻すと言うこと", () => {
    const message = describeMake24TutorialHint(freed.boardState.cards, null);

    expect(message.headline).toBe(
      "残った数では24にならないので\n「待った」を押して戻します",
    );
  });
});

describe("getMake24TutorialProgressRatio", () => {
  const cases = [
    ["始めの盤面", started, 0],
    ["計算を終えた盤面", combined, 1 / 4],
    ["待ったで戻した盤面", searching, 2 / 4],
    ["手を離した盤面", freed, 3 / 4],
    ["24ができた盤面", solved, 1],
  ] as const;

  test.each(cases)("%s の進み具合を返すこと", (_, progress, expected) => {
    const ratio = getMake24TutorialProgressRatio(
      progress.stepIndex,
      progress.boardState,
    );

    expect(ratio).toBe(expected);
  });
});
