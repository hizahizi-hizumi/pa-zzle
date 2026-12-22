import { createNurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import { getNurikabeScoreCriteria } from "@/games/nurikabe/ui/result/NurikabeResultScreen/score-criteria";

// 塗る海34マス・段10・上の段2の問題は、基準時間が 15 + 34 × 2 + 10 × 2 + 2 × 6 = 115秒で、その2倍で速さが0点になる。
const result = createNurikabeResult(
  {
    elapsedMs: 130_000,
    seaErasureCount: 2,
    restartCount: 0,
    undoCount: 1,
    strokeCount: 40,
  },
  { seaCellCount: 34, roundCount: 10, hardRoundCount: 2 },
);

describe("getNurikabeScoreCriteria", () => {
  test("正確さは消した海1マスごとの減点で、速さは塗る海と読みの量から決まる基準時間からの直線で説明すること", () => {
    const criteria = getNurikabeScoreCriteria(result);

    expect(criteria).toEqual([
      {
        label: "正確さ",
        description:
          "60点から、消した海1マスにつき5点を減らす。消した海は、塗った海を、押す・「待った」・「盤面を戻す」で海でなくしたマス。同じマスを0.5秒以内に続けて押して、空白から島の印へ巡らせる途中の海は数えない。「待った」で海に戻したマスは、消した数から外す。",
      },
      {
        label: "速さ",
        description:
          "基準時間01:55以内で40点、03:50以上で0点、その間は時間に応じて減らす。基準時間は盤面把握15秒 + 塗る海34マス × 2秒 + 海か島かを考えて決める所10か所 × 2秒 + 盤面を広く見渡して決める所2か所 × 6秒。",
      },
    ]);
  });
});
