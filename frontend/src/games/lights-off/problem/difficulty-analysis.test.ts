import { analyzeLightsOffDifficulty } from "@/games/lights-off/problem/difficulty-analysis";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";

function createProblem(encodedSolution: string) {
  const { board, flags } = decodeLightsOffSolution(encodedSolution);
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
  const { board, flags } = decodeLightsOffSolution(
    "#----/-----/-----/-----/-----",
  );

  const unanalyzed = [
    [
      "どう押しても消せない明かりを不成立",
      { board, initialLights: flags },
      "invalid",
    ],
    [
      "最少の消し方が2通り以上ある明かりを評価不能",
      createProblem("--#--/#----/-----/#---#/###--"),
      "unsupported",
    ],
  ] as const;

  test.each(unanalyzed)("%sとすること", (_, problem, expected) => {
    const { status } = analyzeLightsOffDifficulty(problem);

    expect(status).toBe(expected);
  });

  test("固まりの数を残りの数と比べない人には、読み切れない問題があること", () => {
    const { status } = analyzeLightsOffDifficulty(
      createProblem("------/#.-.--/##-#.-/-.#---/-##-.-/-----#"),
      { comparesGroupsWithRemaining: false },
    );

    expect(status).toBe("unsupported");
  });
});
