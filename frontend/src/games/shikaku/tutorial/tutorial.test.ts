import { formatShikakuBoard } from "@/games/shikaku/puzzle/board";
import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";
import {
  getShikakuTutorialProgressRatio,
  type ShikakuTutorialAction,
  type ShikakuTutorialBoardState,
  type ShikakuTutorialRuleId,
  shikakuTutorial,
  shikakuTutorialBoard,
} from "@/games/shikaku/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  ShikakuTutorialRuleId,
  ShikakuTutorialBoardState
>;

const { steps } = shikakuTutorial;
const solution = shikakuTutorial.goal().rectangles;

function performAll(
  progress: Progress,
  actions: readonly ShikakuTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(shikakuTutorial, current, action),
    progress,
  );
}

const begun = finishTutorialIntro(startTutorial(shikakuTutorial));
const freePlay = performAll(
  begun,
  steps.map(({ target }) => ({ type: "draw", rectangle: target })),
);

describe("shikakuTutorial の盤面と手順", () => {
  test("ゴールの盤面が、余りなく切り分けたクリアの盤面であること", () => {
    const solved = isShikakuSolved(shikakuTutorialBoard, solution);

    expect(solved).toBe(true);
  });

  test("どの手順の目当ても、決まりに合い、ゴールの盤面にある四角であること", () => {
    const targets = steps.map(({ target }) => target);

    expect(solution).toEqual(expect.arrayContaining(targets));
    expect(
      targets.every((target) =>
        isShikakuRectangleFitting(shikakuTutorialBoard, target),
      ),
    ).toBe(true);
  });

  test("盤面が4×4であること", () => {
    const rows = formatShikakuBoard(shikakuTutorialBoard);

    expect(rows.map((row) => row.length)).toEqual([4, 4, 4, 4]);
  });
});

describe("shikakuTutorial.perform", () => {
  const offStepCases = [
    [
      "目当てと違う四角を引く",
      {
        type: "draw",
        rectangle: { top: 0, left: 0, height: 2, width: 2 },
      },
    ],
    ["四角の無いマスを押す", { type: "remove", cellIndex: 0 }],
  ] as const;

  test.each(offStepCases)(
    "手を引いている間は、%s 手を受け付けないこと",
    (_, action) => {
      const result = performTutorialAction(shikakuTutorial, begun, action);

      expect(result).toBe(begun);
    },
  );

  test("手順の四角をすべて引くと、手を離して残りを任せること", () => {
    const { stepIndex, phase, boardState } = freePlay;

    expect(stepIndex).toBe(steps.length);
    expect(phase).toBe("playing");
    expect(getShikakuTutorialProgressRatio(boardState)).toBe(0.5);
  });

  test("残りを切り分けると、解き終えること", () => {
    const result = performAll(
      freePlay,
      solution.map((rectangle) => ({ type: "draw", rectangle })),
    );

    expect(result.phase).toBe("solved");
    expect(getShikakuTutorialProgressRatio(result.boardState)).toBe(1);
  });
});

describe("shikakuTutorial.describeViolation", () => {
  const cases = [
    [
      "数字の無い",
      { top: 3, left: 0, height: 1, width: 2 },
      "数字の無い四角ができています",
    ],
    [
      "数字が2つ入った",
      { top: 2, left: 0, height: 2, width: 3 },
      "1つの四角に数字が2つ入っています",
    ],
    [
      "マスの数が違う",
      { top: 2, left: 0, height: 1, width: 2 },
      "4の四角が2マスになっています",
    ],
  ] as const;

  test.each(cases)(
    "%s 四角ができたら、どの決まりに合わないかを言うこと",
    (_, rectangle, expected) => {
      const progress = performTutorialAction(shikakuTutorial, freePlay, {
        type: "draw",
        rectangle,
      });

      const message = getTutorialMessage(shikakuTutorial, progress, {
        entry: "home",
        violationSettled: true,
      });

      expect(message.headline).toBe(expected);
    },
  );
});
