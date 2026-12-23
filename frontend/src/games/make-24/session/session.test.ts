import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import {
  canRestartMake24Session,
  canUndoMake24Session,
  combineMake24SessionCards,
  createMake24Session,
  getMake24SessionResult,
  type Make24Session,
  restartMake24Session,
  undoMake24Session,
} from "@/games/make-24/session/session";

const startedAt = 1_000;
const clearedAt = 31_000;

function combineAll(
  session: Make24Session,
  combinations: readonly Make24Combination[],
): Make24Session {
  return combinations.reduce(
    (current, combination) =>
      combineMake24SessionCards(current, combination, clearedAt).session,
    session,
  );
}

const initial = createMake24Session({ numbers: [2, 5, 7, 10] }, startedAt);

/** 7−5＝2、2＋10＝12、12×2＝24 の順に合わせる。 */
const solvingCombinations = [
  { firstIndex: 2, operator: "subtract", secondIndex: 1 },
  { firstIndex: 0, operator: "add", secondIndex: 3 },
  { firstIndex: 3, operator: "multiply", secondIndex: 1 },
] as const satisfies readonly Make24Combination[];

const [firstCombination] = solvingCombinations;
const afterOne = combineAll(initial, solvingCombinations.slice(0, 1));
const afterTwo = combineAll(initial, solvingCombinations.slice(0, 2));
const cleared = combineAll(initial, solvingCombinations);
const finishedWithoutTarget = combineAll(afterTwo, [
  { firstIndex: 3, operator: "add", secondIndex: 1 },
]);

describe("createMake24Session", () => {
  test("4つの数の札を並べて始めること", () => {
    const { status, puzzleState, history } = initial;

    expect(status).toBe("playing");
    expect(puzzleState.map((card) => card?.value.numerator)).toEqual([
      2, 5, 7, 10,
    ]);
    expect(history).toEqual([]);
  });

  test("問題として成り立たない数の組を拒否すること", () => {
    const act = () => createMake24Session({ numbers: [2, 5, 7] }, startedAt);

    expect(act).toThrow(RangeError);
  });
});

describe("combineMake24SessionCards", () => {
  test("2枚を合わせる手を1手として数え、前の盤面を履歴に残すこと", () => {
    const { session, outcome } = combineMake24SessionCards(
      initial,
      firstCombination,
      2_000,
    );

    expect(outcome).toBe("combined");
    expect(session.combinationCount).toBe(1);
    expect(session.history).toEqual([initial.puzzleState]);
    expect(session.status).toBe("playing");
  });

  test("最後の1枚が24になると、その時刻でクリアにすること", () => {
    const { session } = combineMake24SessionCards(
      afterTwo,
      solvingCombinations[2],
      clearedAt,
    );

    expect(session.status).toBe("cleared");
    expect(session.clearedAt).toBe(clearedAt);
  });

  test("最後の1枚が24でなければ、プレイを続けること", () => {
    const { status, clearedAt: finishedAt } = finishedWithoutTarget;

    expect(status).toBe("playing");
    expect(finishedAt).toBeNull();
  });

  describe("0の札がある場合", () => {
    const withZero = combineAll(
      createMake24Session({ numbers: [3, 5, 5, 8] }, startedAt),
      [{ firstIndex: 1, operator: "subtract", secondIndex: 2 }],
    );

    test("0で割る手は、不成立と返して session を変えないこと", () => {
      const { session, outcome } = combineMake24SessionCards(
        withZero,
        { firstIndex: 0, operator: "divide", secondIndex: 2 },
        2_000,
      );

      expect(outcome).toBe("division-by-zero");
      expect(session).toBe(withZero);
    });
  });

  const ignoredCases = [
    ["札の無い場所の札", afterOne, firstCombination],
    [
      "クリア後の札",
      cleared,
      { firstIndex: 1, operator: "add", secondIndex: 1 },
    ],
  ] as const;

  test.each(ignoredCases)(
    "%s を合わせる手は受け付けないこと",
    (_, before, combination) => {
      const { session, outcome } = combineMake24SessionCards(
        before,
        combination,
        2_000,
      );

      expect(outcome).toBe("ignored");
      expect(session).toBe(before);
    },
  );
});

describe("undoMake24Session", () => {
  test("合わせた手を1手ずつ、最初の盤面まで戻すこと", () => {
    const undoneOnce = undoMake24Session(afterTwo);
    const undoneTwice = undoMake24Session(undoneOnce);

    expect(undoneOnce.puzzleState).toEqual(afterOne.puzzleState);
    expect(undoneTwice.puzzleState).toEqual(initial.puzzleState);
    expect(undoneTwice.undoCount).toBe(2);
    expect(undoneTwice.combinationCount).toBe(2);
  });

  test("24以外の1枚が残った盤面からも戻せること", () => {
    const undone = undoMake24Session(finishedWithoutTarget);

    expect(undone.puzzleState).toEqual(afterTwo.puzzleState);
  });

  const unchangedCases = [
    ["最初の盤面", initial],
    ["クリア後の盤面", cleared],
  ] as const;

  test.each(unchangedCases)("%s では何もしないこと", (_, session) => {
    const undone = undoMake24Session(session);

    expect(undone).toBe(session);
  });
});

describe("restartMake24Session", () => {
  test("盤面を最初の4枚に戻し、合わせた手の数を引き継いで回数を数えること", () => {
    const restarted = restartMake24Session(afterTwo);

    expect(restarted.puzzleState).toEqual(initial.puzzleState);
    expect(restarted.history).toEqual([]);
    expect(restarted.restartCount).toBe(1);
    expect(restarted.combinationCount).toBe(2);
    expect(restarted.startedAt).toBe(startedAt);
  });

  const unchangedCases = [
    ["最初の盤面", initial],
    ["戻して最初に戻った盤面", undoMake24Session(afterOne)],
    ["クリア後の盤面", cleared],
  ] as const;

  test.each(unchangedCases)("%s では何もしないこと", (_, session) => {
    const restarted = restartMake24Session(session);

    expect(restarted).toBe(session);
  });
});

describe("canUndoMake24Session と canRestartMake24Session", () => {
  const cases = [
    ["最初の盤面", initial, false],
    ["1手合わせた盤面", afterOne, true],
    ["24以外の1枚が残った盤面", finishedWithoutTarget, true],
    ["クリア後の盤面", cleared, false],
  ] as const;

  test.each(cases)("%s で戻せるかを返すこと", (_, session, expected) => {
    const undoable = canUndoMake24Session(session);
    const restartable = canRestartMake24Session(session);

    expect(undoable).toBe(expected);
    expect(restartable).toBe(expected);
  });
});

describe("getMake24SessionResult", () => {
  test("クリア時刻までの時間と、戻した手を含む事実を返すこと", () => {
    const session = combineAll(
      restartMake24Session(undoMake24Session(afterTwo)),
      solvingCombinations,
    );
    const result = getMake24SessionResult(session);

    expect(result).toEqual({
      expression: {
        kind: "operation",
        left: {
          kind: "operation",
          left: { kind: "number", value: 2 },
          operator: "add",
          right: { kind: "number", value: 10 },
        },
        operator: "multiply",
        right: {
          kind: "operation",
          left: { kind: "number", value: 7 },
          operator: "subtract",
          right: { kind: "number", value: 5 },
        },
      },
      elapsedMs: 30_000,
      combinationCount: 5,
      undoCount: 1,
      restartCount: 1,
    });
  });

  test("クリア前には null を返すこと", () => {
    const result = getMake24SessionResult(finishedWithoutTarget);

    expect(result).toBeNull();
  });
});
