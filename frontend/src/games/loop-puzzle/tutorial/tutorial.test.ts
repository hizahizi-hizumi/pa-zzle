import { isLoopPuzzleSolved } from "@/games/loop-puzzle/puzzle/rules";
import {
  findLoopPuzzleTutorialHint,
  getLoopPuzzleTutorialProgressRatio,
  type LoopPuzzleTutorialAction,
  listLoopPuzzleTutorialCueEdges,
  loopPuzzleTutorial,
  loopPuzzleTutorialBoard,
} from "@/games/loop-puzzle/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

function press(edge: number): LoopPuzzleTutorialAction {
  return { type: "cycle", edge, direction: "forward" };
}

function trace(...dots: readonly number[]): LoopPuzzleTutorialAction[] {
  const [start = 0, ...rest] = dots;
  return [
    { type: "begin-stroke", dot: start },
    ...rest.map((dot) => ({ type: "move-stroke", dot }) as const),
    { type: "end-stroke" },
  ];
}

const started = finishTutorialIntro(startTutorial(loopPuzzleTutorial));

function performAll(
  actions: readonly LoopPuzzleTutorialAction[],
  progress = started,
) {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(loopPuzzleTutorial, current, action),
    progress,
  );
}

const firstStep = [press(13), press(4)];
const secondStep = trace(1, 0, 4);
const thirdStep = [press(14), press(14)];
const handedOver = performAll([...firstStep, ...secondStep, ...thirdStep]);
/** 引き終えた2つの端（左の列の点と、中央の右の点）を、右下を回ってつなぐ。 */
const remainingStroke = trace(4, 8, 9, 13, 14, 15, 11, 10, 6);

describe("loopPuzzleTutorial", () => {
  test("ゴールの盤面が、本番の判定でクリアになること", () => {
    const { session } = loopPuzzleTutorial.goal();

    const solved = isLoopPuzzleSolved(
      loopPuzzleTutorialBoard,
      session.puzzleState,
    );

    expect(solved).toBe(true);
  });

  test("示した線を引くと次の手順へ進み、手順のルールを手に入れること", () => {
    const progress = performAll(firstStep);

    expect(progress.stepIndex).toBe(1);
    expect(progress.earnedRuleIds).toEqual(["clue", "path"]);
  });

  test("手順に無い辺は、押してもなぞっても変えないこと", () => {
    const progress = performAll([press(0), ...trace(0, 1)]);

    expect(progress.boardState.session.puzzleState).toEqual(
      started.boardState.session.puzzleState,
    );
  });

  test("全部の手順を終えると、残りを自由に引けるようにすること", () => {
    const situation = getTutorialSituation(loopPuzzleTutorial, handedOver);

    expect(situation.step).toBeNull();
    expect(handedOver.phase).toBe("playing");
  });

  test("残りの線をなぞって輪を閉じると、解き終えること", () => {
    const progress = performAll(remainingStroke, handedOver);
    const ratio = getLoopPuzzleTutorialProgressRatio(progress.boardState);

    expect(progress.phase).toBe("solved");
    expect(ratio).toBe(1);
  });

  test.each([
    ["枝分かれ", 1, "線が枝分かれしています"],
    ["引きすぎ", 15, "数字より線が多くなっています"],
  ])(
    "手を離した後の%sを、どのルールに当たったかで言うこと",
    (_, edge, headline) => {
      const progress = performAll([press(edge)], handedOver);

      const message = getTutorialMessage(loopPuzzleTutorial, progress, {
        entry: "home",
        violationSettled: true,
      });

      expect(progress.violated).toBe(true);
      expect(message.headline).toBe(headline);
    },
  );
});

describe("listLoopPuzzleTutorialCueEdges", () => {
  test("手順の中で、まだ終えていない辺だけを返すこと", () => {
    const progress = performAll([press(13)]);

    const edges = listLoopPuzzleTutorialCueEdges(
      getTutorialSituation(loopPuzzleTutorial, progress),
      progress.boardState,
    );

    expect(edges).toEqual([4]);
  });
});

describe("findLoopPuzzleTutorialHint", () => {
  test("まだ引いていない答えの線を示すこと", () => {
    const hint = findLoopPuzzleTutorialHint(handedOver.boardState);

    expect(hint?.edge).toBe(6);
  });

  test("答えに無い線があれば、その線を示すこと", () => {
    const { boardState } = performAll([press(9)], handedOver);

    const hint = findLoopPuzzleTutorialHint(boardState);

    expect(hint?.edge).toBe(9);
  });
});
