import { formatShikakuBoard } from "@/games/shikaku/puzzle/board";
import { isShikakuSolved } from "@/games/shikaku/puzzle/rules";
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
  getTutorialSituation,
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
const stepActions = steps.map(
  ({ target }) => ({ type: "draw", rectangle: target }) as const,
);
const freePlay = performAll(begun, stepActions);

describe("shikakuTutorial の盤面と手順", () => {
  test("ゴールの盤面が、余りなく切り分けたクリアの盤面であること", () => {
    const solved = isShikakuSolved(shikakuTutorialBoard, solution);

    expect(solved).toBe(true);
  });

  test("どの手順の目当ても、ゴールの盤面にある四角であること", () => {
    const targets = steps.map(({ target }) => target);

    expect(solution).toEqual(
      expect.arrayContaining(
        targets.map((target) => expect.objectContaining(target)),
      ),
    );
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
    const result = performAll(begun, stepActions);

    expect(result.stepIndex).toBe(steps.length);
    expect(result.phase).toBe("playing");
  });

  test("決まりに反した四角を引くと、違反として伝えること", () => {
    const result = performAll(freePlay, [
      {
        type: "draw",
        rectangle: { top: 3, left: 0, height: 1, width: 2 },
      },
    ]);

    expect(result.violated).toBe(true);
  });

  test("残りを切り分けると、解き終えること", () => {
    const result = performAll(
      freePlay,
      solution.map((rectangle) => ({ type: "draw", rectangle })),
    );

    expect(result.phase).toBe("solved");
  });
});

describe("getShikakuTutorialProgressRatio", () => {
  const cases = [
    ["始まり", begun.boardState, 0],
    ["手順をすべて終えた後", freePlay.boardState, 0.5],
    ["ゴール", shikakuTutorial.goal(), 1],
  ] as const;

  test.each(cases)(
    "%s の盤面に、ゴールの四角がどれだけあるかを返すこと",
    (_, boardState, expected) => {
      const ratio = getShikakuTutorialProgressRatio(boardState);

      expect(ratio).toBe(expected);
    },
  );
});

describe("shikakuTutorial.describeViolation", () => {
  const situation = getTutorialSituation(shikakuTutorial, freePlay);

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
    "%s 四角のある盤面で、どの決まりに合わないかを言うこと",
    (_, rectangle, expected) => {
      const message = shikakuTutorial.describeViolation(situation, {
        rectangles: [{ ...rectangle, wrapIndex: null }],
      });

      expect(message.headline).toBe(expected);
    },
  );
});
