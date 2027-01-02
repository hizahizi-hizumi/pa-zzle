import { listMatchstickSticks } from "@/games/matchstick/puzzle/board";
import {
  isMatchstickSolved,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import {
  findMatchstickTutorialHint,
  type MatchstickTutorialAction,
  matchstickTutorial,
} from "@/games/matchstick/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(matchstickTutorial));
const [liftStep, placeStep] = matchstickTutorial.steps;
const liftAction: MatchstickTutorialAction = {
  kind: "lift",
  stick: liftStep!.target,
};
const placeAction: MatchstickTutorialAction = {
  kind: "move",
  stick: liftStep!.target,
  destination: placeStep!.target,
};
const lifted = performTutorialAction(matchstickTutorial, started, liftAction);
const handedOver = performTutorialAction(
  matchstickTutorial,
  lifted,
  placeAction,
);

describe("matchstickTutorial", () => {
  test("始めの盤面は間違った式で、ゴールの盤面は正しい式であること", () => {
    const startSolved = isMatchstickSolved(matchstickTutorial.start().board);
    const goalSolved = isMatchstickSolved(matchstickTutorial.goal().board);

    expect(startSolved).toBe(false);
    expect(goalSolved).toBe(true);
  });

  test("示した棒を持って示した場所に置くと、手順が終わり、残りの1本を任せること", () => {
    const { step } = getTutorialSituation(matchstickTutorial, handedOver);

    expect(step).toBeNull();
    expect(handedOver).toMatchObject({
      phase: "playing",
      earnedRuleIds: ["change"],
      boardState: { liftedStick: null },
    });
  });

  const ignoredActions = [
    [
      "示していない棒を持つ",
      started,
      {
        kind: "lift",
        stick: listMatchstickSticks(started.boardState.board)[0]!,
      },
    ],
    ["示した場所へ運ぶ途中で棒を放す", lifted, { kind: "release" }],
    [
      "示していない場所に置く",
      lifted,
      {
        kind: "move",
        stick: liftStep!.target,
        destination: { ...placeStep!.target, slot: 5 },
      },
    ],
    [
      "持っていない棒を、示した場所に置く",
      lifted,
      {
        kind: "move",
        stick: listMatchstickSticks(lifted.boardState.board)[0]!,
        destination: placeStep!.target,
      },
    ],
  ] as const satisfies readonly (readonly [
    string,
    typeof started,
    MatchstickTutorialAction,
  ])[];

  test.each(ignoredActions)(
    "手順の間は、%s操作を受けないこと",
    (_, progress, action) => {
      const next = performTutorialAction(matchstickTutorial, progress, action);

      expect(next).toBe(progress);
    },
  );
});

describe("findMatchstickTutorialHint", () => {
  test("手順の後に、示すとおりに棒を持って置くと、正しい式になって解き終えること", () => {
    const stick = findMatchstickTutorialHint(handedOver.boardState)!.target;
    const holding = performTutorialAction(matchstickTutorial, handedOver, {
      kind: "lift",
      stick,
    });
    const destination = findMatchstickTutorialHint(holding.boardState)!.target;
    const solved = performTutorialAction(matchstickTutorial, holding, {
      kind: "move",
      stick,
      destination,
    });

    expect(solved.phase).toBe("solved");
    expect(readMatchstickEquation(solved.boardState.board)).toBe("5-5=0");
  });
});
