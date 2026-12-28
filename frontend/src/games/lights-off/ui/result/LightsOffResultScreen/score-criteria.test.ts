import { createLightsOffResult } from "@/games/lights-off/play/use-lights-off-play";
import { getLightsOffScoreCriteria } from "@/games/lights-off/ui/result/LightsOffResultScreen/score-criteria";

describe("getLightsOffScoreCriteria", () => {
  const result = createLightsOffResult(
    {
      elapsedMs: 60_000,
      pressCount: 9,
      markedCellCount: 6,
      removedMarkCount: 1,
      restartCount: 1,
    },
    6,
  );

  test("正確さは、後から消した印と余分な印だけを減点し、すぐ消した印を数えないと言うこと", () => {
    const [accuracy] = getLightsOffScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "60点から、後から消した印1個につき5点、余分な印1個につき5点を減らす。",
    );
    expect(accuracy?.description).toContain("付けた印をすぐ消せば数えない。");
    expect(accuracy?.description).toContain(
      "消し終えた盤面の印が最少の6マスより多い分",
    );
  });

  test("速さは、最少の数から基準時間を求める式を言うこと", () => {
    const [, speed] = getLightsOffScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 最少6マス × 10秒。",
    );
  });
});
