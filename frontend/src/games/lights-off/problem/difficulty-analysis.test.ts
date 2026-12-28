import {
  analyzeLightsOffDifficulty,
  measureLightsOffShape,
  measureLightsOffStraightSolveChance,
} from "@/games/lights-off/problem/difficulty-analysis";
import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import { createLightGroupCounter } from "@/games/lights-off/problem/generation/light-groups";
import {
  countDirectionsClearedByMemorizedProcedure,
  countDirectionsClearedInFirstPass,
  listLightsOffProcedures,
} from "@/games/lights-off/problem/generation/procedure";
import {
  createLightsOffReadingBoard,
  getLightsMadeByPresses,
  listEquivalentSolutions,
} from "@/games/lights-off/problem/generation/reading-board";
import reference from "@/games/lights-off/problem/generation/shape-reference.json";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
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

describe("読まずに分かる特徴", () => {
  // 期待値は導入調査の調査コードが書き出した値（shape-reference.json の source）。
  test("調査の問題の全部で、規模・跡の重なり・固まりとの差・手順・見た目だけで消える確率が一致すること", () => {
    const features = reference.cases.map(({ solution }) => {
      const { board, flags } = decodeLightsOffSolution(solution);
      const readingBoard = createLightsOffReadingBoard(board);
      const presses = toCellSet(listFlaggedLightsOffCells(flags));
      const lights = getLightsMadeByPresses(readingBoard, presses);
      const { overlappedFootprintCount, ...shape } = measureLightsOffShape(
        readingBoard,
        lights,
        presses,
      );
      const procedures = listLightsOffProcedures(readingBoard);
      const solutions = listEquivalentSolutions(readingBoard, presses);
      return {
        ...shape,
        hiddenPressCount:
          shape.minimumPressCount -
          createLightGroupCounter(readingBoard)(
            lights,
            readingBoard.pressableCells,
          ),
        firstPassDirectionCount: countDirectionsClearedInFirstPass(
          procedures,
          solutions,
        ),
        memorizedProcedureDirectionCount:
          countDirectionsClearedByMemorizedProcedure(procedures, solutions),
        straightSolveChance: measureLightsOffStraightSolveChance(
          readingBoard,
          lights,
          shape.minimumPressCount,
        ),
      };
    });

    expect(features).toEqual(
      reference.cases.map(({ features: expected }) => {
        const { mostLightsOffChance, fullestCrossChance, ...counted } =
          expected;
        return {
          ...counted,
          straightSolveChance: expect.closeTo(
            Math.max(mostLightsOffChance, fullestCrossChance),
            6,
          ),
        };
      }),
    );
  });
});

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
