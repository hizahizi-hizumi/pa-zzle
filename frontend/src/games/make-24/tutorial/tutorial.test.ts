import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import {
  getMake24TutorialProgressRatio,
  make24Tutorial,
} from "@/games/make-24/tutorial/tutorial";
import {
  finishTutorialIntro,
  getCurrentTutorialStep,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(make24Tutorial));

function combine(
  progress: typeof started,
  combination: Make24Combination,
): typeof started {
  return performTutorialAction(make24Tutorial, progress, {
    type: "combine",
    combination,
  });
}

/** 手を引く手順をすべて終え、8と3が残った所。 */
const freed = make24Tutorial.steps.reduce(
  (progress, { combination }) => combine(progress, combination),
  started,
);
const wrong = combine(freed, {
  firstIndex: 1,
  operator: "add",
  secondIndex: 0,
});

describe("make24Tutorial", () => {
  test("ゴールの盤面が24になっていること", () => {
    const { cards } = make24Tutorial.goal();

    expect(isMake24Solved(cards)).toBe(true);
  });

  test("手順と違う手を受け付けないこと", () => {
    const progress = combine(started, {
      firstIndex: 1,
      operator: "subtract",
      secondIndex: 3,
    });

    expect(progress).toBe(started);
  });

  test("手順をすべて終えると、手を離して残りを解かせること", () => {
    const step = getCurrentTutorialStep(make24Tutorial, freed);

    expect(step).toBeNull();
    expect(freed.phase).toBe("playing");
  });

  test("残った2つの数で24を作ると解き終えること", () => {
    const progress = combine(freed, {
      firstIndex: 0,
      operator: "multiply",
      secondIndex: 1,
    });

    expect(progress.phase).toBe("solved");
  });

  test("最後の数が24でなければ、戻し方を言うこと", () => {
    const message = getTutorialMessage(make24Tutorial, wrong, {
      entry: "home",
      violationSettled: true,
    });

    expect(message.headline).toBe("最後に残った数が24ではありません");
  });

  test("待ったで、手を離した所までだけ戻せること", () => {
    const undone = performTutorialAction(make24Tutorial, wrong, {
      type: "undo",
    });
    const undoneAgain = performTutorialAction(make24Tutorial, undone, {
      type: "undo",
    });

    expect(undone.boardState).toEqual(freed.boardState);
    expect(undoneAgain).toBe(undone);
  });
});

describe("getMake24TutorialProgressRatio", () => {
  const cases = [
    ["始めの盤面", make24Tutorial.start(), 0],
    ["手順をすべて終えた盤面", freed.boardState, 2 / 3],
    ["最後の数が24でない盤面", wrong.boardState, 2 / 3],
    ["24ができた盤面", make24Tutorial.goal(), 1],
  ] as const;

  test.each(cases)("%s の進み具合を返すこと", (_, boardState, expected) => {
    const ratio = getMake24TutorialProgressRatio(boardState);

    expect(ratio).toBe(expected);
  });
});
