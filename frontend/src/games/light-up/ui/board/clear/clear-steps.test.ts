import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import { createLightUpFigureCells } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

describe("listLightUpClearSteps", () => {
  describe("カメラの数ごとの場合", () => {
    const cases = [
      ["カメラ3台", ["*#*", "###", "*##"], 3],
      [
        "カメラ9台",
        [".*2*..", "*.#..0", "..*2..", "..3*..", "1.*#*.", "*..0.*"],
        3,
      ],
      [
        "カメラ21台",
        [
          ".*#.*.....",
          "*...12*1.*",
          "1#...*..#.",
          "..*1...*2.",
          ".01.*.1#*.",
          "*1.*##*..#",
          "##*#*2.*..",
          "##.*#*..1*",
          "*.0#1#####",
          ".*#.*.....",
        ],
        5,
      ],
    ] as const;

    test.each(cases)("%s を3〜5段にまとめること", (_, rows, expected) => {
      const { size, cells } = createLightUpFigureCells(rows);

      const { stepCount } = listLightUpClearSteps(size, cells);

      expect(stepCount).toBe(expected);
    });
  });

  describe("6×6 の答えの場合", () => {
    const { size, cells } = createLightUpFigureCells([
      ".*2*..",
      "*.#..0",
      "..*2..",
      "..3*..",
      "1.*#*.",
      "*..0.*",
    ]);
    const steps = listLightUpClearSteps(size, cells);

    test("カメラを上の行から順に、段の番号が下がらないように割り当てること", () => {
      const bulbSteps = steps.bulbSteps.filter((step) => step !== null);

      expect(bulbSteps).toEqual([...bulbSteps].sort((a, b) => a - b));
      expect(new Set(bulbSteps)).toEqual(new Set([0, 1, 2]));
    });

    test("床を、それを映すカメラのうちいちばん早い段で明るくし、壁には段を付けないこと", () => {
      const floorSteps = steps.floorSteps;

      expect(floorSteps[0]).toBe(0);
      expect(floorSteps[2]).toBeNull();
      expect(
        cells.every(
          ({ square }, cellIndex) =>
            (square.kind === "white") === (floorSteps[cellIndex] !== null),
        ),
      ).toBe(true);
    });
  });
});
