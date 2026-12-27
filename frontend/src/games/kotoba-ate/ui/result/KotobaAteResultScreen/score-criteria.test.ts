import { calculateKotobaAteSpeedScoreRule } from "@/games/kotoba-ate/score";
import { getKotobaAteScoreCriteria } from "@/games/kotoba-ate/ui/result/KotobaAteResultScreen/score-criteria";

describe("getKotobaAteScoreCriteria", () => {
  test("目安の回数と、超えた1回ごとに減らす点を示すこと", () => {
    const [efficiency] = getKotobaAteScoreCriteria({
      speedRule: calculateKotobaAteSpeedScoreRule({
        targetGuessCount: 4,
        wordLength: 4,
      }),
    });

    expect(efficiency?.label).toBe("効率");
    expect(efficiency?.description).toContain(
      "目安の4回以内に当てれば80点。目安を超えると、1回につき10点を減らす。",
    );
  });
});
