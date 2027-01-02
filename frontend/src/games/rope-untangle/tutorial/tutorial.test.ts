import {
  createProblemSeededRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  findRopeEndBlock,
  isRopeUntangleCleared,
  listUntangledRopeIds,
} from "@/games/rope-untangle/puzzle/rules";
import {
  findRopeUntangleTutorialHint,
  type RopeUntangleTutorialAction,
  type RopeUntangleTutorialBoardState,
  type RopeUntangleTutorialRuleId,
  ropeUntangleTutorial,
  ropeUntangleTutorialBoard,
} from "@/games/rope-untangle/tutorial/tutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialBoardState
>;

function perform(
  progress: Progress,
  ...actions: readonly RopeUntangleTutorialAction[]
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(ropeUntangleTutorial, current, action),
    progress,
  );
}

function press(hole: number): RopeUntangleTutorialAction {
  return { type: "press", hole };
}

function drop(
  fromHole: number,
  toHole: number | null,
): RopeUntangleTutorialAction {
  return { type: "drop", fromHole, toHole };
}

const playing = finishTutorialIntro(startTutorial(ropeUntangleTutorial));
const clearingTop = perform(playing, press(3));
const movingLower = perform(clearingTop, drop(6, 8));
const released = perform(movingLower, drop(3, 6));

test("ゴールの盤面で、どのロープも重ならないこと", () => {
  const cleared = isRopeUntangleCleared(ropeUntangleTutorial.goal().ropes);

  expect(cleared).toBe(true);
});

describe("手を引く手順", () => {
  test("最初に押す端のロープに、次の手順でどけるロープだけが乗っていること", () => {
    const { ropes } = playing.boardState;

    const block = findRopeEndBlock(ropeUntangleTutorialBoard, ropes, 3);

    const topRope = ropes.find(({ holes }) => holes.includes(6));
    expect(block).toEqual({
      reason: "covered",
      coveringRopeIds: [topRope?.id],
    });
  });

  test("どけたロープと、次に動かしたロープが、どちらもほどけること", () => {
    const untangledCounts = [clearingTop, movingLower, released].map(
      ({ boardState }) => listUntangledRopeIds(boardState.ropes).length,
    );

    expect(untangledCounts).toEqual([0, 1, 2]);
  });

  test("端を押してから穴を押しても、運んだときと同じ手順を終えること", () => {
    const pressed = perform(clearingTop, press(6), press(8));

    expect(pressed).toEqual(movingLower);
  });

  const ignoredActions = [
    ["別の端を押す", press(0)],
    ["別の穴へ運ぶ", drop(6, 4)],
    ["別の端を運ぶ", drop(0, 8)],
  ] as const;

  test.each(ignoredActions)(
    "手順に無い操作では盤面を変えないこと: %s",
    (_, action) => {
      const ignored = perform(clearingTop, action);

      expect(ignored).toBe(clearingTop);
    },
  );
});

describe("手を離した後", () => {
  test("ルールを全部渡し、重なりを残すこと", () => {
    const { stepIndex, earnedRuleIds, boardState } = released;

    expect(stepIndex).toBe(ropeUntangleTutorial.steps.length);
    expect(earnedRuleIds).toEqual(
      ropeUntangleTutorial.rules.map(({ id }) => id),
    );
    expect(isRopeUntangleCleared(boardState.ropes)).toBe(false);
  });

  test("どのロープも重ならなくなったら解き終えること", () => {
    const { phase } = perform(released, drop(0, 3));

    expect(phase).toBe("solved");
  });

  test("穴の無い所で離すと、選びを外して盤はそのままにすること", () => {
    const dropped = perform(released, press(0), drop(0, null));

    expect(dropped.boardState).toEqual(released.boardState);
  });

  test("選びを外すと、盤はそのままにすること", () => {
    const deselected = perform(released, press(0), { type: "release" });

    expect(deselected.boardState).toEqual(released.boardState);
  });

  test("端を選んで、上にロープが乗っている端を押すと、選びを外して盤はそのままにすること", () => {
    const pressed = perform(released, press(0), press(1));

    expect(pressed.boardState).toEqual(released.boardState);
  });

  test("でたらめに動かした盤からも、ヒントのとおりに動かし続ければ解けること", () => {
    const random = createProblemSeededRandom("rope-untangle:tutorial");
    const holes = Array.from({ length: 10 }, (_, hole) => hole);
    const phases = Array.from({ length: 10 }, () => {
      let progress = released;
      for (let count = 0; count < 30; count += 1) {
        const strayed = perform(
          progress,
          drop(
            pickProblemValue(holes, random),
            pickProblemValue(holes, random),
          ),
        );
        progress = strayed.phase === "playing" ? strayed : progress;
      }
      for (let count = 0; count < 20 && progress.phase === "playing"; ) {
        const hint = findRopeUntangleTutorialHint(progress.boardState)!;
        progress = perform(progress, drop(hint.fromHole, hint.toHole));
        count += 1;
      }
      return progress.phase;
    });

    expect(new Set(phases)).toEqual(new Set(["solved"]));
  });
});
