import {
  type LightsOffReadingStep,
  readLightsOffProblem,
} from "@/games/lights-off/problem/generation/human-solver";
import { getLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";

function readFromPresses(rows: readonly string[]) {
  const { board, flags } = parseLightsOffGrid(rows);
  const { solved, steps } = readLightsOffProblem(
    getLightsOffReadingBoard(board.size),
    applyLightsOffPresses(
      board,
      flags.map(() => false),
      flags,
    ),
  );
  return { solved, steps, pressedCells: listPressedCells(steps) };
}

function listPressedCells(steps: readonly LightsOffReadingStep[]): number[] {
  return steps
    .flatMap(({ pressedCells }) => pressedCells)
    .sort((left, right) => left - right);
}

describe("readLightsOffProblem", () => {
  test("1つの十字は、先を追わずに真ん中のマスへ決めること", () => {
    const { solved, steps, pressedCells } = readFromPresses([
      "-----",
      "-----",
      "--#--",
      "-----",
      "-----",
    ]);

    expect(solved).toBe(true);
    expect(pressedCells).toEqual([12]);
    expect(Math.max(...steps.map(({ depth }) => depth))).toBe(0);
  });

  const assumedReadings = [
    [
      "仮に押して2つ先",
      [
        "-------",
        "-#-----",
        "--#---#",
        "-------",
        "------#",
        "------#",
        "------#",
      ],
      2,
      5,
    ],
    [
      "仮に押して4つ先",
      [
        "-------",
        "-------",
        "------#",
        "---##--",
        "--##---",
        "-#-----",
        "-------",
      ],
      4,
      12,
    ],
  ] as const;

  test.each(assumedReadings)(
    "見るだけでは決まらない段を、%sまで追って決めること",
    (_, rows, depth, checkedCellCount) => {
      const { solved, steps } = readFromPresses(rows);
      const assumedSteps = steps.filter((step) => step.depth > 0);

      expect(solved).toBe(true);
      expect(assumedSteps).toMatchObject([{ depth, checkedCellCount }]);
    },
  );

  test("4つ先まで追っても決まらない明かりは、読み切れないとすること", () => {
    const { solved } = readFromPresses([
      "--#--",
      "#----",
      "-----",
      "#---#",
      "###--",
    ]);

    expect(solved).toBe(false);
  });
});
