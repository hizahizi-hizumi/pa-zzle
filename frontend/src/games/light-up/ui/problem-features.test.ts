import { difficultyLevels } from "@/games/difficulty";
import {
  listLightUpPoolEntries,
  readLightUpEncodedBoardFeatures,
} from "@/games/light-up/problem/problem-pool";
import {
  formatLightUpProblemFeatures,
  lightUpProblemFeatureAxisDisplays,
} from "@/games/light-up/ui/problem-features";

describe("formatLightUpProblemFeatures", () => {
  test("数字のある黒いマスの数と盤面の大きさを示すこと", () => {
    const features = formatLightUpProblemFeatures({ size: 6, clueCount: 7 });

    expect(features).toEqual([
      { label: "数字", value: "7個" },
      { label: "盤面", value: "6×6" },
    ]);
  });
});

describe("数字の数をまとめる幅", () => {
  const { rangeWidth } =
    lightUpProblemFeatureAxisDisplays["clue-count"].valueFormat;

  test.each(difficultyLevels.map(({ id }) => id))(
    "レベル %s の問題集で、絞り込みの選択肢を2〜8個にすること",
    (difficulty) => {
      const groups = new Set(
        listLightUpPoolEntries(difficulty).map((entry) =>
          Math.floor(
            readLightUpEncodedBoardFeatures(entry[5]).clueCount / rangeWidth,
          ),
        ),
      );

      expect(groups.size).toBeGreaterThanOrEqual(2);
      expect(groups.size).toBeLessThanOrEqual(8);
    },
  );
});
