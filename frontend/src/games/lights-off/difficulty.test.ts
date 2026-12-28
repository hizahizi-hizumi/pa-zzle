import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  type LightsOffLevelCombination,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import {
  analyzeLightsOffDifficulty,
  type LightsOffDifficultyFeatures,
} from "@/games/lights-off/problem/difficulty-analysis";
import reference from "@/games/lights-off/problem/generation/difficulty-reference.json";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";

// 期待値は導入調査の調査コードが書き出した値（difficulty-reference.json の source）。
const cases = reference.cases.map((entry) => {
  const { board, flags } = decodeLightsOffSolution(entry.lights);
  return {
    ...entry,
    assessment: assessLightsOffDifficulty(
      analyzeLightsOffDifficulty({ board, initialLights: flags }),
    ),
  };
});

const combinations: readonly LightsOffLevelCombination[] = difficultyLevels.map(
  ({ id }) => lightsOffLevelCombinations[id],
);

describe("assessLightsOffDifficulty", () => {
  test("調査の問題の全部で、状態とレベルが一致すること", () => {
    const levels = cases.map(({ assessment }) =>
      assessment.status === "classified"
        ? assessment.difficulty
        : assessment.status,
    );

    expect(levels).toEqual(
      cases.map(({ state, level }) => {
        // 調査は、示した押し方より少なく消せる問題を不成立とした。明かりだけを受け取ると、最少の消し方で評価する。
        const status = state === "invalid" ? "unsupported" : state;
        return level === 0 ? status : String(level);
      }),
    );
  });

  test("調査の問題の全部で、特徴が一致すること", () => {
    const features = cases.flatMap(({ assessment, features: expected }) =>
      expected && "features" in assessment ? [assessment.features] : [],
    );

    expect(features).toEqual(
      cases.flatMap(({ features: expected }) => {
        if (!expected) {
          return [];
        }
        const { mostLightsOffChance, fullestCrossChance, ...counted } =
          expected;
        return [
          {
            ...counted,
            overlappedFootprintCount:
              counted.minimumPressCount - counted.clearFootprintCount,
            straightSolveChance: expect.closeTo(
              Math.max(mostLightsOffChance, fullestCrossChance),
              6,
            ),
          },
        ];
      }),
    );
  });

  const hardest: LightsOffDifficultyFeatures = {
    size: 7,
    holeCount: 5,
    minimumPressCount: 9,
    lightCount: 14,
    clearFootprintCount: 0,
    overlappedFootprintCount: 9,
    readingDepth: 3,
    stepCount: 4,
    deepStepCount: 2,
    heaviestStepCost: 24,
    totalCost: 40,
    entryCount: 0,
    hiddenPressCount: 2,
    firstPassDirectionCount: 0,
    memorizedProcedureDirectionCount: 0,
    straightSolveChance: 0,
  };
  const boundaries = [
    ["重さが上限ちょうどの問題をレベル5にする", {}, "5"],
    ["重さが上限を超えると外す", { heaviestStepCost: 25 }, null],
    [
      "覚えた手順で消える向きがあると外す",
      { memorizedProcedureDirectionCount: 1 },
      null,
    ],
    ["見た目だけで消えることがあると外す", { straightSolveChance: 0.1 }, null],
    [
      "3手先が要らなければ、穴の数で許すレベル4にする",
      { readingDepth: 2, holeCount: 4 },
      "4",
    ],
    ["1か所目が1手先で決まると外す", { entryCount: 1 }, null],
  ] as const;

  test.each(boundaries)("%sこと", (_, change, expected) => {
    const assessment = assessLightsOffDifficulty({
      status: "analyzed",
      features: { ...hardest, ...change },
    });

    expect(
      assessment.status === "classified" ? assessment.difficulty : null,
    ).toBe(expected);
  });
});

describe("lightsOffLevelCombinations", () => {
  test("上のレベルほど、読みの深さ・見えない押し・止まる回数・穴の下限を下げないこと", () => {
    const keys = [
      "readingDepth",
      "hiddenPressCount",
      "deepStepCount",
      "holeCount",
      "size",
      "minimumPressCount",
    ] as const;

    const lowered = combinations
      .slice(1)
      .flatMap((combination, index) =>
        keys.filter(
          (key) => combination[key].minimum < combinations[index]![key].minimum,
        ),
      );

    // レベル3は、固まりの数と押す数の差ではなく、読みの深さで分ける。
    expect(lowered).toEqual(["hiddenPressCount"]);
  });

  test("どの2つのレベルにも、両方に当たる問題が無いこと", () => {
    const overlapping = combinations.flatMap((left, index) =>
      combinations
        .slice(index + 1)
        .filter((right) =>
          (Object.keys(left) as (keyof LightsOffLevelCombination)[]).every(
            (key) =>
              isInNumericRange(left[key].minimum, right[key]) ||
              isInNumericRange(right[key].minimum, left[key]),
          ),
        ),
    );

    expect(overlapping).toEqual([]);
  });
});
