import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import {
  getMake24TutorialProgressRatio,
  make24Tutorial,
  make24TutorialLastCombination,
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

function combine(progress: Progress, combination: Make24Combination): Progress {
  return performTutorialAction(make24Tutorial, progress, {
    type: "combine",
    combination,
  });
}

function undo(progress: Progress): Progress {
  return performTutorialAction(make24Tutorial, progress, { type: "undo" });
}

function mustUndo(progress: Progress): boolean {
  return mustUndoMake24Tutorial(
    getTutorialSituation(make24Tutorial, progress),
    progress.boardState,
  );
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

function canMake24(cards: Make24Cards): boolean {
  return (
    isMake24Solved(cards) ||
    listCombinations(cards).some((combination) => {
      const result = combineMake24Cards(cards, combination);
      return result.status === "combined" && canMake24(result.cards);
    })
  );
}

const [guidedStep, searchStep] = make24Tutorial.steps;
/** 8ができ、1と4が残った所。 */
const searching = combine(started, guidedStep!.combination);
/** 手を引く手順をすべて終え、8と3が残った所。 */
const freed = combine(searching, searchStep!.combination);
const wrongInSearch = combine(searching, {
  firstIndex: 2,
  operator: "add",
  secondIndex: 0,
});
const wrongAtLast = combine(freed, {
  firstIndex: 1,
  operator: "add",
  secondIndex: 0,
});

describe("make24Tutorial", () => {
  test("手順と最後の手をつなぐと、ゴールの盤面になること", () => {
    const { boardState, phase } = combine(freed, make24TutorialLastCombination);

    expect(phase).toBe("solved");
    expect(boardState.cards).toEqual(make24Tutorial.goal().cards);
    expect(isMake24Solved(boardState.cards)).toBe(true);
  });

  describe("操作を教える手順の場合", () => {
    test("示した手のほかは、受け付けないこと", () => {
      const others = listCombinations(started.boardState.cards)
        .map((combination) => combine(started, combination))
        .filter((progress) => progress !== started);

      expect(others).toEqual([searching]);
    });

    test("示した手の後、24を作れる盤面のままであること", () => {
      const solvable = canMake24(searching.boardState.cards);

      expect(solvable).toBe(true);
    });
  });

  describe("8ができて、3を作る手を選ばせる手順の場合", () => {
    test("24へ届く手は、残りの1と4で3を作る1つだけであること", () => {
      const reaching = listCombinations(searching.boardState.cards).filter(
        (combination) => {
          const result = combineMake24Cards(
            searching.boardState.cards,
            combination,
          );
          return result.status === "combined" && canMake24(result.cards);
        },
      );

      expect(reaching).toEqual([searchStep!.combination]);
    });

    test("使う2つの数だけでも、記号と押す順に2通り以上の手があること", () => {
      const { firstIndex, secondIndex } = searchStep!.combination;

      const choices = listCombinations(searching.boardState.cards).filter(
        (combination) =>
          [firstIndex, secondIndex].includes(combination.firstIndex) &&
          [firstIndex, secondIndex].includes(combination.secondIndex),
      );

      expect(choices).toHaveLength(8);
    });

    test("外れた手は、本番と同じく合わせ、できた数と戻し方を言うこと", () => {
      const message = getMessage(wrongInSearch);

      expect(wrongInSearch.boardState.cards).not.toEqual(
        searching.boardState.cards,
      );
      expect(message).toEqual({
        headline: "4+1は5になりました",
        detail: "「待った」で戻して1と4で3を作ります",
      });
    });

    test("押す順が逆の手は、順を替えると言うこと", () => {
      const reversed = combine(searching, {
        firstIndex: 0,
        operator: "subtract",
        secondIndex: 2,
      });

      const message = getMessage(reversed);

      expect(message).toEqual({
        headline: "1−4は−3になりました",
        detail: "「待った」で戻して押す順を替えます",
      });
    });

    test("外れた手の後は、待っただけを受け付け、手順の盤面へ戻ること", () => {
      const ignored = combine(wrongInSearch, {
        firstIndex: 1,
        operator: "add",
        secondIndex: 0,
      });
      const undone = undo(wrongInSearch);

      expect(mustUndo(wrongInSearch)).toBe(true);
      expect(ignored).toBe(wrongInSearch);
      expect(undone.boardState).toEqual(searching.boardState);
      expect(mustUndo(undone)).toBe(false);
    });
  });

  describe("手を離した場合", () => {
    test("手順を示さず、残りを解かせること", () => {
      const step = getCurrentTutorialStep(make24Tutorial, freed);

      expect(step).toBeNull();
      expect(freed.phase).toBe("playing");
    });

    test("24にならない手もあり、どの記号で24になるかを選ばせること", () => {
      const outcomes = listCombinations(freed.boardState.cards).map(
        (combination) => combine(freed, combination).phase,
      );

      expect(new Set(outcomes)).toEqual(new Set(["solved", "playing"]));
    });

    test("最後の数が24でなければ、残った数と戻し方を言うこと", () => {
      const message = getMessage(wrongAtLast);

      expect(message).toEqual({
        headline: "最後に残った11は24ではありません",
        detail: "「待った」で戻して別の計算を試します",
      });
    });

    test("待ったで、手を離した所までだけ戻せること", () => {
      const undone = undo(wrongAtLast);
      const undoneAgain = undo(undone);

      expect(undone.boardState).toEqual(freed.boardState);
      expect(undoneAgain).toBe(undone);
    });
  });
});

describe("getMake24TutorialProgressRatio", () => {
  const solved = combine(freed, make24TutorialLastCombination);
  const cases = [
    ["始めの盤面", started, 0],
    ["1手目を終えた盤面", searching, 1 / 3],
    ["2手目で外れた盤面", wrongInSearch, 1 / 3],
    ["手順をすべて終えた盤面", freed, 2 / 3],
    ["最後の数が24でない盤面", wrongAtLast, 2 / 3],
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
