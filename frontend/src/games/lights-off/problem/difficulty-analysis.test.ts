import { analyzeLightsOffDifficulty } from "@/games/lights-off/problem/difficulty-analysis";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";

function createProblem(rows: readonly string[]) {
  const { board, flags } = parseLightsOffGrid(rows);
  return {
    board,
    initialLights: applyLightsOffPresses(
      board,
      flags.map(() => false),
      flags,
    ),
  };
}

describe("analyzeLightsOffDifficulty", () => {
  test("読み切れる問題の、押すマス・見た目・先を追う長さ・読む量を返すこと", () => {
    const analysis = analyzeLightsOffDifficulty(
      createProblem([
        "-------",
        "-#-----",
        "--#---#",
        "-------",
        "------#",
        "------#",
        "------#",
      ]),
    );

    expect(analysis).toMatchObject({
      status: "analyzed",
      solution: [8, 16, 20, 34, 41, 48],
      features: {
        size: 7,
        minimumPressCount: 6,
        glance: "never",
        readingDepth: 2,
        stepCount: 8,
        heaviestStepCellCount: 5,
        checkedCellCount: 12,
      },
    });
  });

  const { board, flags } = parseLightsOffGrid([
    "#----",
    "-----",
    "-----",
    "-----",
    "-----",
  ]);
  const unanalyzed = [
    [
      "どう押しても消せない明かりを不成立",
      { board, initialLights: flags },
      "invalid",
    ],
    [
      "読んでも押すマスが決まらない明かりを評価不能",
      createProblem(["--#--", "#----", "-----", "#---#", "###--"]),
      "unsupported",
    ],
  ] as const;

  test.each(unanalyzed)("%sとすること", (_, problem, expected) => {
    const { status } = analyzeLightsOffDifficulty(problem);

    expect(status).toBe(expected);
  });
});
