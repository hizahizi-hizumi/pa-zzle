import { getPlacedTangramPolygon } from "@/games/tangram/puzzle/board";
import { getTangramPolygonCenter } from "@/games/tangram/puzzle/pieces";
import { isTangramSolved } from "@/games/tangram/puzzle/rules";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import {
  _private,
  findTangramTutorialHint,
  getTangramTutorialProgressRatio,
  tangramTutorial,
  tangramTutorialBoard,
} from "@/games/tangram/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const { solution } = _private;
const [mediumIndex, parallelogramIndex, smallIndex] = [2, 3, 5] as const;

const beginning = finishTutorialIntro(startTutorial(tangramTutorial));

function perform(actions: readonly TangramAction[]) {
  return actions.reduce(
    (progress, action) =>
      performTutorialAction(tangramTutorial, progress, action),
    beginning,
  );
}

function tap(pieceIndex: number): TangramAction {
  return { type: "tap", pieceIndex };
}

function carry(pieceIndex: number): TangramAction {
  return {
    type: "drop",
    pieceIndex,
    center: getTangramPolygonCenter(
      getPlacedTangramPolygon(solution, pieceIndex)!,
    ),
  };
}

const flip: TangramAction = { type: "flip", pieceIndex: parallelogramIndex };
const turnMedium = [tap(mediumIndex), tap(mediumIndex)];
const guided = [...turnMedium, carry(mediumIndex), flip];
const freePlay = perform(guided);

describe("tangramTutorial", () => {
  test("始めの盤面とゴールの盤面が、同じ影の未完成と完成であること", () => {
    const states = [tangramTutorial.start(), tangramTutorial.goal()];

    const solved = states.map(({ puzzleState }) =>
      isTangramSolved(tangramTutorialBoard, puzzleState),
    );

    expect(solved).toEqual([false, true]);
  });

  test("手順のとおりに進めると、手を離すところまで進むこと", () => {
    const { stepIndex, phase, earnedRuleIds } = perform(guided);

    expect(stepIndex).toBe(tangramTutorial.steps.length);
    expect(phase).toBe("playing");
    expect(earnedRuleIds).toEqual(["turn"]);
  });

  test("手を離した後に残りを置くと、解き終えること", () => {
    const { phase } = perform([
      ...guided,
      carry(parallelogramIndex),
      tap(smallIndex),
      tap(smallIndex),
      carry(smallIndex),
    ]);

    expect(phase).toBe("solved");
  });

  const ignoredCases = [
    ["ほかのピースを押す", tap(smallIndex)],
    ["向きを合わせる前に運ぶ", carry(mediumIndex)],
    ["先に平行四辺形を裏返す", flip],
  ] as const;

  test.each(ignoredCases)("回す手順で%s手を受け付けないこと", (_, action) => {
    const progress = performTutorialAction(tangramTutorial, beginning, action);

    expect(progress).toBe(beginning);
  });

  describe("置いてあるピースに重ねて離した場合", () => {
    const violated = perform([
      ...guided,
      { type: "drop", pieceIndex: smallIndex, center: { x: 1, y: 2 } },
    ]);

    test("重なったことを言うこと", () => {
      const message = getTutorialMessage(tangramTutorial, violated, {
        entry: "home",
        violationSettled: true,
      });

      expect(message.headline).toBe("置いてあるピースに重なりました");
    });
  });
});

describe("findTangramTutorialHint", () => {
  test("向きの合っている手元のピースは、運ぶことを示すこと", () => {
    const hint = findTangramTutorialHint(freePlay.boardState);

    expect(hint).toMatchObject({
      pieceIndex: parallelogramIndex,
      gesture: "carry",
      showsTarget: true,
    });
  });

  describe("平行四辺形をもう一度裏返した場合", () => {
    const { boardState } = perform([...guided, flip]);

    test("裏返すことを示すこと", () => {
      const hint = findTangramTutorialHint(boardState);

      expect(hint).toMatchObject({
        pieceIndex: parallelogramIndex,
        gesture: "flip",
      });
    });
  });

  describe("答えと違う所にピースを置いた場合", () => {
    const boardState = {
      ...freePlay.boardState,
      puzzleState: freePlay.boardState.puzzleState.with(smallIndex, {
        ...freePlay.boardState.puzzleState[smallIndex]!,
        position: solution[parallelogramIndex]!.position,
      }),
    };

    test("手元に戻すことを示すこと", () => {
      const hint = findTangramTutorialHint(boardState);

      expect(hint).toMatchObject({
        pieceIndex: smallIndex,
        gesture: "press",
        showsTarget: false,
      });
    });
  });
});

describe("getTangramTutorialProgressRatio", () => {
  test("始めに手元にある3枚のうち、置き終えた割合を返すこと", () => {
    const ratio = getTangramTutorialProgressRatio(freePlay.boardState);

    expect(ratio).toBeCloseTo(1 / 3, 6);
  });
});
