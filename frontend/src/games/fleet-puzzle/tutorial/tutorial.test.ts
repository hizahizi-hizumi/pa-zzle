import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import { isFleetPuzzleSolved } from "@/games/fleet-puzzle/puzzle/rules";
import { createFleetPuzzlePress } from "@/games/fleet-puzzle/puzzle/transitions";
import {
  type FleetPuzzleTutorialAction,
  type FleetPuzzleTutorialRuleId,
  findFleetPuzzleTutorialHint,
  fleetPuzzleTutorial,
  fleetPuzzleTutorialBoard,
  getFleetPuzzleTutorialProgressRatio,
} from "@/games/fleet-puzzle/tutorial/tutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<FleetPuzzleTutorialRuleId, FleetPuzzleMarks>;

function press(cellIndex: number): FleetPuzzleTutorialAction {
  return { type: "stroke", stroke: createFleetPuzzlePress(cellIndex) };
}

function perform(
  progress: Progress,
  actions: readonly FleetPuzzleTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(fleetPuzzleTutorial, current, action),
    progress,
  );
}

const firstStep = finishTutorialIntro(startTutorial(fleetPuzzleTutorial));
const fillSecondColumn: FleetPuzzleTutorialAction = {
  type: "fill-line",
  line: { axis: "column", index: 1 },
};
const freePlay = perform(firstStep, [
  press(0),
  press(2),
  press(4),
  fillSecondColumn,
]);

describe("fleetPuzzleTutorial", () => {
  test("解き終えた盤面が、本番の判定で解けていること", () => {
    const goal = fleetPuzzleTutorial.goal();

    expect(isFleetPuzzleSolved(fleetPuzzleTutorialBoard, goal)).toBe(true);
  });

  test("手順に無いマスを押しても、盤面を変えないこと", () => {
    const progress = perform(firstStep, [press(10)]);

    expect(progress).toBe(firstStep);
  });

  test("手順のマスを全部船にすると、次の手順へ進むこと", () => {
    const progress = perform(firstStep, [press(0), press(2)]);

    expect(progress.stepIndex).toBe(1);
  });

  test("手順をすべて終えると、手を離すこと", () => {
    const { stepIndex, phase } = freePlay;

    expect(stepIndex).toBe(fleetPuzzleTutorial.steps.length);
    expect(phase).toBe("playing");
  });

  test("残りの船を置くと解き終えること", () => {
    const progress = perform(freePlay, [press(15), press(17), press(18)]);

    expect(progress.phase).toBe("solved");
  });
});

describe("describeViolation", () => {
  const cases = [
    ["くっついた船", [8], "船がくっついています"],
    ["数字より多い船", [10], "船が数字より多くなっています"],
  ] as const;

  test.each(cases)(
    "%s を、当たったルールで言うこと",
    (_, cellIndices, expected) => {
      const progress = perform(freePlay, cellIndices.map(press));
      const message = fleetPuzzleTutorial.describeViolation(
        { step: null, earnedRuleIds: [] },
        progress.boardState,
      );

      expect(progress.violated).toBe(true);
      expect(message.headline).toBe(expected);
    },
  );
});

describe("findFleetPuzzleTutorialHint", () => {
  const cases = [
    ["残りの船を置く前", freePlay.boardState, 15],
    ["左端を置いた後", freePlay.boardState.with(15, "ship"), 17],
    [
      "違うマスに船がある",
      freePlay.boardState.with(15, "ship").with(10, "ship"),
      10,
    ],
    ["解き終えた", fleetPuzzleTutorial.goal(), undefined],
  ] as const;

  test.each(cases)("%s 盤面で示すマスを返すこと", (_, marks, expected) => {
    const hint = findFleetPuzzleTutorialHint(marks);

    expect(hint?.cellIndex).toBe(expected);
  });
});

describe("getFleetPuzzleTutorialProgressRatio", () => {
  test("見つけた船のマスの割合を返すこと", () => {
    const ratio = getFleetPuzzleTutorialProgressRatio(freePlay.boardState);

    expect(ratio).toBeCloseTo(4 / 7);
  });
});
