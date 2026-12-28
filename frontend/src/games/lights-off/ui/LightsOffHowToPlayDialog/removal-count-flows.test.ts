import {
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
import { getLightsOffFigureLights } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { lightsOffRemovalCountFigures } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/removal-count-flows";

function listMarks(presses: LightsOffCellFlags | undefined): number[] {
  return listFlaggedLightsOffCells(presses ?? []);
}

describe("lightsOffRemovalCountFigures", () => {
  const cases = [
    ["付けた印を/続けて押して/消す", [[0, 2], [2]], ["押す"], 0],
    [
      "ほかのマスを/押してから/消す",
      [
        [0, 2],
        [0, 1, 2],
        [1, 2],
      ],
      ["押す", "押す"],
      1,
    ],
    ["「盤面を戻す」で/全部/消す", [[0, 2], []], ["盤面を/戻す"], 2],
  ] as const;

  test.each(cases)(
    "「%s」の流れのコマ・矢印の言葉・数が、本番の session で手を進めた結果と合うこと",
    (caption, expectedMarks, expectedSteps, expectedCount) => {
      const figure = lightsOffRemovalCountFigures.find(
        (candidate) => candidate.caption === caption,
      );

      const marks = figure?.frames.map(({ figure: { presses } }) =>
        listMarks(presses),
      );

      expect(marks).toEqual(expectedMarks);
      expect(figure?.steps).toEqual(expectedSteps);
      expect(figure?.removedMarkCount).toBe(expectedCount);
    },
  );

  test("どのコマも、全部消えた盤面にならないこと", () => {
    const darkFrames = lightsOffRemovalCountFigures.flatMap(({ frames }) =>
      frames.filter(({ figure }) =>
        areAllLightsOff(getLightsOffFigureLights(figure)),
      ),
    );

    expect(darkFrames).toEqual([]);
  });

  test("押して進めたコマだけに、押したマスを持たせること", () => {
    const pressedCells = lightsOffRemovalCountFigures.map(({ frames }) =>
      frames.map(({ pressedCellIndex }) => pressedCellIndex),
    );

    expect(pressedCells).toEqual([
      [null, 0],
      [null, 1, 0],
      [null, null],
    ]);
  });
});
