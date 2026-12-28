import { createLightsOffResult } from "@/games/lights-off/play/use-lights-off-play";
import { getLightsOffScoreCriteria } from "@/games/lights-off/ui/result/LightsOffResultScreen/score-criteria";

describe("getLightsOffScoreCriteria", () => {
  const result = createLightsOffResult(
    {
      elapsedMs: 60_000,
      moveCount: 9,
    },
    { minimumPressCount: 6, imaginedPressCount: 13 },
  );

  test("正確さは、最短より多い手数だけを減点すること", () => {
    const [accuracy] = getLightsOffScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "60点から、余分な手数1手につき3点を減らす。余分な手数は、最短の6手より多い分。",
    );
  });

  test("速さは、最短の手数と、確かめるマスの数から基準時間を求める式を言うこと", () => {
    const [, speed] = getLightsOffScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 最短6手 × 2秒 + 確かめるマス13か所 × 6秒。",
    );
  });
});
