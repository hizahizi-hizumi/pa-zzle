import { difficultyLevels } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  lightsOffLevelCombinations,
} from "@/games/lights-off/difficulty";
import type { LightsOffDifficultyFeatures } from "@/games/lights-off/problem/difficulty-analysis";

const features: LightsOffDifficultyFeatures = {
  size: 6,
  holeCount: 0,
  chaseStartCount: 1,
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
  const shaped = { holeCount: 4, chaseStartCount: 2, minimumPressCount: 6 };
  const levels = [
    ["見た目だけで消せることがある", { glance: "sometimes" }, "1"],
    ["見た目だけでは消せず、見れば決まる", {}, "2"],
    [
      "四角い盤で、仮に決めて2つ先まで追う",
      { readingDepth: 2, heaviestStepCellCount: 5 },
      "3",
    ],
    [
      "四角い盤で、仮に決めて4つ先まで追う",
      { readingDepth: 4, heaviestStepCellCount: 12 },
      "3",
    ],
    [
      "四角でない盤で、仮に決めて2つ先まで追う",
      { ...shaped, readingDepth: 2, heaviestStepCellCount: 5 },
      "4",
    ],
    [
      "四角でない盤で、仮に決めて4つ先まで追う",
      { ...shaped, readingDepth: 4, heaviestStepCellCount: 12 },
      "5",
    ],
  ] as const;

  test.each(levels)(
    "大きさが同じでも、%s問題を、その読みのレベルに分けること",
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

  test("いつも見た目だけで消せる問題を、提供範囲の外とすること", () => {
    const { status } = assess({ glance: "always" });

    expect(status).toBe("out-of-range");
  });

  test("1つ当てれば追うだけで消える、四角でない盤の問題を、提供範囲の外とすること", () => {
    const { status } = assess({
      ...shaped,
      chaseStartCount: 1,
      readingDepth: 2,
      heaviestStepCellCount: 5,
    });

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
  const bounds = [
    ["size", "minimum"],
    ["size", "maximum"],
    ["minimumPressCount", "minimum"],
    ["minimumPressCount", "maximum"],
    ["chaseStartCount", "minimum"],
    ["readingDepth", "minimum"],
    ["heaviestStepCellCount", "minimum"],
  ] as const;

  test.each(bounds)("上のレベルほど、%s の %s を下げないこと", (key, bound) => {
    const values = combinations.map((ranges) => ranges[key][bound]);

    expect(values).toEqual([...values].sort((left, right) => left - right));
  });
});
