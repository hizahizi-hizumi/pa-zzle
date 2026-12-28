import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  type LightsOffLevelCombination,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import type { LightsOffDifficultyFeatures } from "@/games/lights-off/problem/difficulty-analysis";

const combinations: readonly LightsOffLevelCombination[] = difficultyLevels.map(
  ({ id }) => lightsOffLevelCombinations[id],
);

describe("assessLightsOffDifficulty", () => {
  const unanalyzed = [
    ["消せない明かり", "invalid"],
    ["人が追える深さの読みでは決まらない問題", "unsupported"],
  ] as const;

  test.each(unanalyzed)(
    "%sは、どのレベルにも入れず %s のまま返すこと",
    (_, status) => {
      const assessment = assessLightsOffDifficulty({ status });

      expect(assessment).toEqual({ status });
    },
  );

  const hardest: LightsOffDifficultyFeatures = {
    size: 7,
    holeCount: 5,
    minimumPressCount: 9,
    lightCount: 14,
    clearFootprintCount: 0,
    overlappedFootprintCount: 9,
    readingDepth: 3,
    stepCount: 4,
    unlitStepCount: 1,
    stopCount: 2,
    heaviestStepCost: 24,
    totalCost: 40,
    entryCount: 0,
    hiddenPressCount: 2,
    litOnlyReadingDepth: 4,
    rememberingReadingDepth: 3,
    rememberingStopCount: 2,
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
    ["1か所目が1手先で決まると外す", { entryCount: 1 }, null],
    [
      "押さないマスを覚えておけば2手先で解ける問題を外す",
      { rememberingReadingDepth: 2 },
      null,
    ],
    [
      "2手先までで解け、1段の重さが軽ければ、穴の数で許すレベル4にする",
      {
        holeCount: 4,
        readingDepth: 2,
        rememberingReadingDepth: 2,
        litOnlyReadingDepth: 3,
        heaviestStepCost: 14,
      },
      "4",
    ],
    [
      "2手先の問題でも、重い段が1つしか無ければ外す",
      {
        holeCount: 4,
        readingDepth: 2,
        rememberingReadingDepth: 2,
        litOnlyReadingDepth: 3,
        heaviestStepCost: 14,
        stopCount: 1,
      },
      null,
    ],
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
      "litOnlyReadingDepth",
      "rememberingReadingDepth",
      "hiddenPressCount",
      "stopCount",
      "rememberingStopCount",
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

    // レベル3は、固まりの数と押す数の差ではなく、消えているマスを使うかどうかで分ける。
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
