import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  _private,
  findLightsOffTutorialHintCell,
  getLightsOffTutorialLights,
  type LightsOffTutorialBoardState,
  type LightsOffTutorialRuleId,
  lightsOffTutorial,
} from "@/games/lights-off/tutorial/tutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const { solutionCells } = _private;

type Progress = TutorialProgress<
  LightsOffTutorialRuleId,
  LightsOffTutorialBoardState
>;

function pressCells(progress: Progress, cellIndices: readonly number[]) {
  return cellIndices.reduce(
    (current, cellIndex) =>
      performTutorialAction(lightsOffTutorial, current, { cellIndex }),
    progress,
  );
}

const playing = finishTutorialIntro(startTutorial(lightsOffTutorial));
const guidedCells = lightsOffTutorial.steps.map(
  ({ pressedCellIndex }) => pressedCellIndex,
);
const released = pressCells(playing, guidedCells);

describe("lightsOffTutorial", () => {
  test("ゴールの盤で、明かりが全部消えていること", () => {
    const lights = getLightsOffTutorialLights(lightsOffTutorial.goal());

    expect(lights).not.toContain(true);
  });

  test("手順のマスを順に押すと、ルールを全部渡し、答えのマスを1つ残して手を離すこと", () => {
    const { stepIndex, earnedRuleIds, phase, boardState } = pressCells(
      playing,
      guidedCells,
    );

    expect(stepIndex).toBe(lightsOffTutorial.steps.length);
    expect(earnedRuleIds).toEqual(lightsOffTutorial.rules.map(({ id }) => id));
    expect(phase).toBe("playing");
    expect(listFlaggedLightsOffCells(boardState.presses)).toEqual(
      solutionCells.slice(0, -1),
    );
  });

  test("手を引いている間は、手順に無いマスを押しても進めないこと", () => {
    const pressed = pressCells(playing, [0]);

    expect(pressed).toBe(playing);
  });

  test("手を離した後は、答えに無いマスを押せて、押し直して解けること", () => {
    const strayed = pressCells(released, [0]);
    const solved = pressCells(strayed, [0, ...solutionCells.slice(-1)]);

    expect(strayed.boardState.presses[0]).toBe(true);
    expect(solved.phase).toBe("solved");
  });
});

describe("findLightsOffTutorialHintCell", () => {
  const cases = [
    ["答えのマスが残る盤では、そのマス", released, solutionCells.at(-1)],
    [
      "答えに無いマスを押した盤では、印を消すマス",
      pressCells(released, [0]),
      0,
    ],
  ] as const;

  test.each(cases)("%sを返すこと", (_, { boardState }, expected) => {
    const cellIndex = findLightsOffTutorialHintCell(boardState);

    expect(cellIndex).toBe(expected);
  });
});
