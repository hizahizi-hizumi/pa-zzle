import { calculateKotobaAteSpeedScoreRule } from "@/games/kotoba-ate/score";
import { getKotobaAteScoreCriteria } from "@/games/kotoba-ate/ui/result/KotobaAteResultScreen/score-criteria";

describe("getKotobaAteScoreCriteria", () => {
  test("その問題の目安の回数と、超えた1回ごとに減らす点を示すこと", () => {
    const [efficiency] = getKotobaAteScoreCriteria({
      targetGuessCount: 4,
      speedRule: calculateKotobaAteSpeedScoreRule(4),
    });

    expect(efficiency?.label).toBe("効率");
    expect(efficiency?.description).toContain(
      "目安の4回以内に当てれば70点。目安を超えると、1回につき15点を減らす。",
    );
  });
});
