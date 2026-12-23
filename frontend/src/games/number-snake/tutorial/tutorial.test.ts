import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import {
  _private,
  deduceNumberSnakeTutorialNumbers,
  findNumberSnakeTutorialHint,
  findNumberSnakeTutorialViolationFixCellIndex,
  getNumberSnakeTutorialProgressRatio,
  type NumberSnakeTutorialAction,
  type NumberSnakeTutorialBoardState,
  type NumberSnakeTutorialRuleId,
  numberSnakeTutorial,
} from "@/games/number-snake/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  NumberSnakeTutorialRuleId,
  NumberSnakeTutorialBoardState
>;

const { solution } = _private;
const { steps } = numberSnakeTutorial;

function pressAt(row: number, column: number): NumberSnakeTutorialAction {
  return { type: "press", cellIndex: (row - 1) * 4 + (column - 1) };
}

function pressNumber(number: number): NumberSnakeTutorialAction {
  return { type: "press", cellIndex: solution.indexOf(number) };
}

function perform(
  progress: Progress,
  actions: readonly NumberSnakeTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(numberSnakeTutorial, current, action),
    progress,
  );
}

const firstStep = finishTutorialIntro(startTutorial(numberSnakeTutorial));
const secondStep = perform(firstStep, [pressNumber(2)]);
const thirdStep = perform(secondStep, [pressNumber(6)]);
const freePlay = perform(thirdStep, [pressNumber(7)]);

function getHeadline(progress: Progress): string {
  return getTutorialMessage(numberSnakeTutorial, progress, {
    entry: "home",
    violationSettled: true,
  }).headline;
}

describe("チュートリアルの盤面", () => {
  function solveByReading(start: NumberSnakeNumbers): NumberSnakeNumbers {
    let numbers = start;
    for (;;) {
      const [deduction] = deduceNumberSnakeTutorialNumbers(numbers);
      if (!deduction) {
        return numbers;
      }
      numbers = numbers.map((number, cellIndex) =>
        cellIndex === deduction.cellIndex ? deduction.number : number,
      );
    }
  }

  test("前後の数字から決まる所だけをたどって、始めから答えまで解けること", () => {
    const solved = solveByReading(
      numberSnakeTutorial.start().session.puzzleState,
    );

    expect(solved).toEqual(solution);
  });

  test("7を置くと、決まっていなかった4が決まること", () => {
    function listDeduced(progress: Progress): number[] {
      return deduceNumberSnakeTutorialNumbers(
        progress.boardState.session.puzzleState,
      ).map(({ number }) => number);
    }

    const before = listDeduced(thirdStep);
    const after = listDeduced(freePlay);

    expect(before).not.toContain(4);
    expect(after).toContain(4);
  });
});

describe("手順", () => {
  test("2を置き、6を押して7を選び、7を置くと、手を離すこと", () => {
    const placedTwo = perform(firstStep, [pressNumber(2)]);
    const selectedSeven = perform(placedTwo, [pressNumber(6)]);
    const placedSeven = perform(selectedSeven, [pressNumber(7)]);

    expect(placedTwo.stepIndex).toBe(1);
    expect(selectedSeven.stepIndex).toBe(2);
    expect(selectedSeven.boardState.session.selectedNumber).toBe(7);
    expect(placedSeven.stepIndex).toBe(steps.length);
  });

  test("並んだ数字から7を選んでも、選ぶ手順を終えること", () => {
    const progress = perform(secondStep, [{ type: "select", number: 7 }]);

    expect(progress.stepIndex).toBe(2);
  });

  const ignoredCases = [
    ["2を置く手順で、ほかの空いているマス", firstStep, pressAt(4, 1)],
    [
      "2を置く手順で、並んだほかの数字",
      firstStep,
      { type: "select", number: 7 },
    ],
    ["6を押す手順で、空いているマス", secondStep, pressAt(4, 1)],
    ["7を置く手順で、見えているほかの数字", thirdStep, pressNumber(3)],
    ["7を置く手順で、前の手順で置いた2", thirdStep, pressNumber(2)],
  ] as const;

  test.each(ignoredCases)("%sは受け付けないこと", (_, progress, action) => {
    const next = performTutorialAction(numberSnakeTutorial, progress, action);

    expect(next).toBe(progress);
  });
});

describe("離れた所に置いた場合", () => {
  const violated = perform(thirdStep, [pressAt(4, 1)]);

  test("どの数字が離れているかを言い、外すマスを返すこと", () => {
    const headline = getHeadline(violated);
    const fixCellIndex = findNumberSnakeTutorialViolationFixCellIndex(
      violated.boardState,
    );

    expect(violated.violated).toBe(true);
    expect(headline).toBe("6と7が離れています");
    expect(fixCellIndex).toBe(12);
  });

  test("外して置き直すと、手順を終えること", () => {
    const progress = perform(violated, [pressAt(4, 1), pressNumber(7)]);

    expect(progress.stepIndex).toBe(3);
    expect(progress.violated).toBe(false);
  });
});

describe("手を離した後", () => {
  const remaining = [4, 5, 10, 12, 13];

  test("残りを全部置くと解き終えること", () => {
    const progress = perform(
      freePlay,
      remaining.flatMap((number): NumberSnakeTutorialAction[] => [
        { type: "select", number },
        pressNumber(number),
      ]),
    );
    const ratio = getNumberSnakeTutorialProgressRatio(progress.boardState);

    expect(progress.phase).toBe("solved");
    expect(ratio).toBe(1);
  });

  test("ヒントは、選んでいる数字が決まるならそのマスと、前後の数字を返すこと", () => {
    const hint = findNumberSnakeTutorialHint({
      ...freePlay.boardState,
      session: { ...freePlay.boardState.session, selectedNumber: 4 },
    });

    expect(hint).toMatchObject({
      cellIndex: solution.indexOf(4),
      numberToSelect: null,
      reasonCellIndices: [solution.indexOf(3), solution.indexOf(6)],
    });
  });

  test("ヒントは、選んでいる数字がまだ決まらなければ、先に選ぶ数字も返すこと", () => {
    const hint = findNumberSnakeTutorialHint({
      ...freePlay.boardState,
      session: { ...freePlay.boardState.session, selectedNumber: 10 },
    });

    expect(hint?.numberToSelect).toBe(4);
  });

  test("ヒントは、答えと違うマスに置いた数字があれば、先にそれを外させること", () => {
    const mistaken = perform(freePlay, [
      { type: "select", number: 10 },
      pressNumber(12),
    ]);

    const hint = findNumberSnakeTutorialHint(mistaken.boardState);

    expect(mistaken.violated).toBe(false);
    expect(hint?.cellIndex).toBe(solution.indexOf(12));
  });
});
