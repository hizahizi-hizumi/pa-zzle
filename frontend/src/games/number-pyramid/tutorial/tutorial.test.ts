import { isNumberPyramidSolved } from "@/games/number-pyramid/puzzle/rules";
import {
  getNumberPyramidSessionBoard,
  type NumberPyramidSession,
} from "@/games/number-pyramid/session/session";
import {
  type NumberPyramidTutorialAction,
  type NumberPyramidTutorialRuleId,
  numberPyramidTutorial,
} from "@/games/number-pyramid/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  NumberPyramidTutorialRuleId,
  NumberPyramidSession
>;

function perform(
  progress: Progress,
  actions: readonly NumberPyramidTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(numberPyramidTutorial, current, action),
    progress,
  );
}

const playing = finishTutorialIntro(startTutorial(numberPyramidTutorial));
const [firstStep] = numberPyramidTutorial.steps;
const guidedActions = numberPyramidTutorial.steps.flatMap(
  ({ cellIndex, digit }): NumberPyramidTutorialAction[] => [
    { type: "select", cellIndex },
    { type: "input", digit },
  ],
);
const released = perform(playing, guidedActions);
const lastCell = 3;

function enterLast(digit: 4 | 6): Progress {
  return perform(released, [
    { type: "select", cellIndex: lastCell },
    { type: "input", digit },
  ]);
}

function readHeadline(progress: Progress): string {
  return getTutorialMessage(numberPyramidTutorial, progress, {
    entry: "home",
    violationSettled: true,
  }).headline;
}

describe("numberPyramidTutorial", () => {
  test("ゴールの盤面が、始めの盤面の答えになっていること", () => {
    const { clues } = numberPyramidTutorial.start().problem;
    const goal = getNumberPyramidSessionBoard(numberPyramidTutorial.goal());

    expect(isNumberPyramidSolved(goal)).toBe(true);
    expect(
      clues.cells.every(
        (clue, cellIndex) => clue === null || clue === goal.cells[cellIndex],
      ),
    ).toBe(true);
  });

  test("手順どおりに進めると、2つの決まりを教えて手を離すこと", () => {
    const { stepIndex, earnedRuleIds, phase } = released;

    expect(stepIndex).toBe(numberPyramidTutorial.steps.length);
    expect(earnedRuleIds).toEqual(["sum", "distinct"]);
    expect(phase).toBe("playing");
  });

  test("手を引いている間は、手順に無い操作を受けないこと", () => {
    const strayed = perform(playing, [
      { type: "select", cellIndex: lastCell },
      { type: "input", digit: firstStep!.digit },
    ]);

    expect(strayed).toBe(playing);
  });

  test("足し算が合わない数を入れると、わけを言うこと", () => {
    const headline = readHeadline(enterLast(6));

    expect(headline).toBe("赤い所は足し算が合っていません");
  });

  test("最後の数を入れると、残りが埋まって解き終えること", () => {
    const { phase, boardState } = enterLast(4);

    expect(phase).toBe("solved");
    expect(getNumberPyramidSessionBoard(boardState).cells).not.toContain(null);
  });
});
