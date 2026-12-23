import { createSkyscrapersResult } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { getSkyscrapersScoreCriteria } from "@/games/skyscrapers/ui/result/SkyscrapersResultScreen/score-criteria";

const sessionResult = {
  elapsedMs: 100_000,
  retractionCount: 1,
  undoCount: 0,
  restartCount: 0,
};

describe("getSkyscrapersScoreCriteria", () => {
  const cases = [
    [
      "軽い並びだけを読む問題",
      {
        buildingCount: 16,
        lightStallCount: 3,
        heavyStallCount: 0,
        crossCheckCount: 0,
      },
      "基準時間は盤面把握10秒 + 建てるビル16棟 × 4秒 + 並びを読む所3か所 × 10秒。",
    ],
    [
      "多くの並びも突き合わせも読む問題",
      {
        buildingCount: 49,
        lightStallCount: 7,
        heavyStallCount: 7,
        crossCheckCount: 3,
      },
      "基準時間は盤面把握10秒 + 建てるビル49棟 × 4秒 + 並びを読む所7か所 × 10秒 + 多くの並びを読む所7か所 × 25秒 + 縦と横を突き合わせる所3か所 × 1分。",
    ],
  ] as const;

  test.each(cases)(
    "%s の基準時間の式を、要る項だけで示すこと",
    (_, workload, expected) => {
      const [speed] = getSkyscrapersScoreCriteria(
        createSkyscrapersResult(sessionResult, workload),
      );

      expect(speed?.label).toBe("速さ");
      expect(speed?.description).toContain(expected);
    },
  );

  test("建て直しの減点と数え方を示すこと", () => {
    const [, accuracy] = getSkyscrapersScoreCriteria(
      createSkyscrapersResult(sessionResult, cases[0][1]),
    );

    expect(accuracy?.label).toBe("正確さ");
    expect(accuracy?.description).toContain(
      "25点から、建て直し1回につき5点を減らす。",
    );
    expect(accuracy?.description).toContain(
      "ほかのマスを選ぶ前に、同じマスで高さを変えた分は数えない。",
    );
  });
});
