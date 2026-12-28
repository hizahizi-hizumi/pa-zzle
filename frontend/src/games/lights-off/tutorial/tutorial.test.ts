import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  areAllLightsOff,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import {
  _private,
  findLightsOffTutorialHint,
  getLightsOffTutorialLights,
  type LightsOffTutorialBoardState,
  type LightsOffTutorialRuleId,
  lightsOffTutorial,
  lightsOffTutorialBoard,
  listLightsOffTutorialStepCells,
} from "@/games/lights-off/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const { crossCenter, adjacentPair, edgePair } = _private;
const [firstOfPair, secondOfPair] = adjacentPair;
const strayCell = 0;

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
const searchingPair = pressCells(playing, [crossCenter]);
const searchingCenter = pressCells(searchingPair, [firstOfPair]);
const released = pressCells(searchingCenter, [secondOfPair]);

function listMarkedCells({ boardState }: Progress): number[] {
  return listFlaggedLightsOffCells(boardState.presses);
}

function listLitCells({ boardState }: Progress): number[] {
  return listFlaggedLightsOffCells(getLightsOffTutorialLights(boardState));
}

function listShapeLights(
  shapeCells: readonly number[],
  progress: Progress,
): number[] {
  return listLitCells(progress).filter((cellIndex) =>
    shapeCells.includes(cellIndex),
  );
}

describe("チュートリアルの盤面", () => {
  test("ゴールの盤面で、明かりが全部消えていること", () => {
    const lights = getLightsOffTutorialLights(lightsOffTutorial.goal());

    expect(areAllLightsOff(lights)).toBe(true);
  });

  test("十字・輪・端の輪の3つが、上下左右でくっつかずに見えること", () => {
    const shapes = [[crossCenter], adjacentPair, edgePair].map((pressedCells) =>
      listLitCells(playing).filter((cellIndex) =>
        pressedCells.some((pressed) =>
          listLightsOffAffectedCells(lightsOffTutorialBoard, pressed).includes(
            cellIndex,
          ),
        ),
      ),
    );
    const touching = shapes.flatMap((shape, order) =>
      shape.filter((cellIndex) =>
        shapes.some(
          (other, otherOrder) =>
            otherOrder !== order &&
            listLightsOffAffectedCells(lightsOffTutorialBoard, cellIndex).some(
              (neighbor) => other.includes(neighbor),
            ),
        ),
      ),
    );

    expect(shapes.map((shape) => shape.length)).toEqual([5, 6, 4]);
    expect(shapes.flat()).toHaveLength(listLitCells(playing).length);
    expect(touching).toEqual([]);
  });
});

describe("手を引く手順", () => {
  test("操作を教える手順だけ押すマスを指し、読みの手順は指さずに探させること", () => {
    const pointed = lightsOffTutorial.steps.map((step) => step.pointed);

    expect(pointed).toEqual([true, false, false]);
  });

  test("押すマスを探す手順では、浮かび上がらせた形の中に、押すマスとほかのマスの両方があること", () => {
    const counts = [searchingPair, searchingCenter].map(
      ({ boardState, stepIndex }) => {
        const step = lightsOffTutorial.steps[stepIndex];
        const answers = step
          ? listLightsOffTutorialStepCells(step, boardState)
          : [];
        return {
          answers: answers.length,
          choices: step?.shapeCellIndices.length,
        };
      },
    );

    expect(counts).toEqual([
      { answers: 2, choices: 8 },
      { answers: 1, choices: 8 },
    ]);
  });

  test("最初の手で、見えている十字がそのまま全部消えること", () => {
    const [step] = lightsOffTutorial.steps;
    const shapeCells = step?.shapeCellIndices ?? [];

    const before = listShapeLights(shapeCells, playing);
    const after = listShapeLights(shapeCells, searchingPair);

    expect(before).toEqual(shapeCells.toSorted((a, b) => a - b));
    expect(after).toEqual([]);
  });

  test("輪の中で消えて見えるのが、押す2マスだけであること", () => {
    const shapeCells = lightsOffTutorial.steps[1]?.shapeCellIndices ?? [];

    const dark = shapeCells.filter(
      (cellIndex) => !listLitCells(searchingPair).includes(cellIndex),
    );

    expect(dark).toEqual([firstOfPair, secondOfPair]);
  });

  test.each([
    ["上のマス", firstOfPair, secondOfPair],
    ["下のマス", secondOfPair, firstOfPair],
  ] as const)(
    "隣り合う2マスの%sから押しても、残りのマスを真ん中とする十字だけが残り、次の手順へ進むこと",
    (_, pressedCell, restCell) => {
      const progress = pressCells(searchingPair, [pressedCell]);
      const step = lightsOffTutorial.steps[2];

      const remaining = listShapeLights(step?.shapeCellIndices ?? [], progress);

      expect(progress.stepIndex).toBe(2);
      expect(remaining).toEqual(
        listLightsOffAffectedCells(lightsOffTutorialBoard, restCell).toSorted(
          (a, b) => a - b,
        ),
      );
      expect(
        step && listLightsOffTutorialStepCells(step, progress.boardState),
      ).toEqual([restCell]);
    },
  );

  test("指しているマスのほかは、押しても盤面が変わらないこと", () => {
    const pressed = pressCells(playing, [strayCell]);

    expect(pressed).toBe(playing);
  });

  describe("探す手順で、手順に無いマスを押した場合", () => {
    const strayed = pressCells(searchingPair, [strayCell]);

    test("本番と同じに明かりを変えて印を付け、戻し方と今の手順ですることを言うこと", () => {
      const message = getTutorialMessage(lightsOffTutorial, strayed, {
        entry: "home",
        violationSettled: true,
      });

      expect(listMarkedCells(strayed)).toEqual([strayCell, crossCenter]);
      expect(message).toEqual({
        headline: "いま押したマスをもう一度押すと\n押す前に戻ります",
        detail: "戻したら輪の中の2マスのどちらかを押します",
      });
    });

    test("押し直すまでほかのマスを受けず、押し直すと元の盤面と一言に戻ること", () => {
      const ignored = pressCells(strayed, [firstOfPair]);
      const undone = pressCells(strayed, [strayCell]);

      const message = getTutorialMessage(lightsOffTutorial, undone, {
        entry: "home",
        violationSettled: true,
      });

      expect(ignored).toBe(strayed);
      expect(undone.boardState).toEqual(searchingPair.boardState);
      expect(message).toEqual(lightsOffTutorial.steps[1]?.message);
    });
  });
});

describe("手を離した後", () => {
  test("ルールを全部渡し、盤面の端で切れた輪だけを残すこと", () => {
    const { stepIndex, earnedRuleIds, phase } = released;

    expect(stepIndex).toBe(lightsOffTutorial.steps.length);
    expect(earnedRuleIds).toEqual(lightsOffTutorial.rules.map(({ id }) => id));
    expect(phase).toBe("playing");
    expect(listMarkedCells(released)).toEqual([crossCenter, ...adjacentPair]);
    expect(listLitCells(released)).toEqual([25, 26, 30, 33]);
  });

  test("どちらから押しても、残った十字の真ん中を押せば解けること", () => {
    const phases = [edgePair, edgePair.toReversed()].map(
      (cells) => pressCells(released, cells).phase,
    );

    expect(phases).toEqual(["solved", "solved"]);
  });

  test.each([
    ["左のマス", 31, 32],
    ["右のマス", 32, 31],
  ] as const)(
    "端の輪の%sを押すと、残りのマスを真ん中とする、下の切れた十字だけが残ること",
    (_, pressedCell, restCell) => {
      const progress = pressCells(released, [pressedCell]);

      const remaining = listLitCells(progress);

      expect(remaining).toEqual(
        listLightsOffAffectedCells(lightsOffTutorialBoard, restCell).toSorted(
          (a, b) => a - b,
        ),
      );
    },
  );

  test("どのマスを押した盤面からも、ヒントのとおりに押し続ければ解けること", () => {
    const solvedPhases = released.boardState.presses.map((_, cellIndex) => {
      let progress = pressCells(released, [cellIndex]);
      for (let count = 0; count < 4; count += 1) {
        const [hinted] =
          findLightsOffTutorialHint(progress.boardState)?.cellIndices ?? [];
        if (hinted !== undefined) {
          progress = pressCells(progress, [hinted]);
        }
      }
      return progress.phase;
    });

    expect(new Set(solvedPhases)).toEqual(new Set(["solved"]));
  });
});

describe("findLightsOffTutorialHint", () => {
  const cases = [
    [
      "端の輪が残る盤面では、輪の中の2マスの両方",
      [],
      edgePair,
      [25, 26, 30, 31, 32, 33],
    ],
    ["端の十字が残る盤面では、その真ん中", [31], [32], [26, 31, 32, 33]],
    [
      "余分な印のある盤面では、その印のマス",
      [strayCell],
      [strayCell],
      [0, 1, 6],
    ],
    [
      "伝えた形の印を消した盤面では、そのマス",
      [crossCenter],
      [crossCenter],
      [1, 6, 7, 8, 13],
    ],
  ] as const;

  test.each(cases)(
    "%sと、その形を返すこと",
    (_, pressedCells, expected, shape) => {
      const { boardState } = pressCells(released, pressedCells);

      const hint = findLightsOffTutorialHint(boardState);

      expect(hint?.cellIndices).toEqual(expected);
      expect(hint?.shapeCellIndices.toSorted((a, b) => a - b)).toEqual(shape);
    },
  );
});
