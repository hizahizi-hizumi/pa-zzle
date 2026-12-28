import { difficultyLevels } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import type { LightsOffDifficultyFeatures } from "@/games/lights-off/problem/difficulty-analysis";

const features: LightsOffDifficultyFeatures = {
  size: 6,
  minimumPressCount: 5,
  lightCount: 12,
  glance: "never",
  readingDepth: 0,
  stepCount: 6,
  heaviestStepCellCount: 1,
  checkedCellCount: 6,
};

function assess(change: Partial<LightsOffDifficultyFeatures>) {
  return assessLightsOffDifficulty({
    status: "analyzed",
    features: { ...features, ...change },
    steps: [],
    solution: [],
  });
}

describe("assessLightsOffDifficulty", () => {
  const levels = [
    ["いつも見た目だけで消せる", { glance: "always" }, "1"],
    ["見た目だけで消せることがある", { glance: "sometimes" }, "2"],
    ["見た目だけでは消せず、見れば決まる", {}, "3"],
    [
      "仮に決めて2つ先まで追う",
      { readingDepth: 2, heaviestStepCellCount: 5 },
      "4",
    ],
    [
      "仮に決めて4つ先まで追う",
      { readingDepth: 4, heaviestStepCellCount: 12 },
      "5",
    ],
  ] as const;

  test.each(levels)(
    "大きさと押す数が同じでも、%s問題を、別のレベルに分けること",
    (_, change, expected) => {
      const assessment = assess(change);

      expect(assessment).toMatchObject({
        status: "classified",
        difficulty: expected,
      });
    },
  );

  test("仮に決めて頭に置くマスが多すぎる問題を、提供しないこと", () => {
    const { status } = assess({ readingDepth: 4, heaviestStepCellCount: 14 });

    expect(status).toBe("out-of-range");
  });

  test.each(["invalid", "unsupported"] as const)(
    "分析できなかった問題の状態 %s をそのまま返すこと",
    (status) => {
      const assessment = assessLightsOffDifficulty({ status });

      expect(assessment).toEqual({ status });
    },
  );
});

describe("lightsOffLevelCombinations", () => {
  const combinations = difficultyLevels.map(
    ({ id }) => lightsOffLevelCombinations[id],
  );
  const keys = [
    "size",
    "minimumPressCount",
    "readingDepth",
    "heaviestStepCellCount",
  ] as const;

  test.each(keys)("上のレベルほど、%s の下限と上限を下げないこと", (key) => {
    const minimums = combinations.map((ranges) => ranges[key].minimum);
    const maximums = combinations.map((ranges) => ranges[key].maximum);

    expect(minimums).toEqual([...minimums].sort((left, right) => left - right));
    expect(maximums).toEqual([...maximums].sort((left, right) => left - right));
  });
});
