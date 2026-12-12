import { createNurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import { getNurikabeScoreCriteria } from "@/games/nurikabe/ui/result/NurikabeResultScreen/score-criteria";

// 塗る海が34マスの問題は、基準時間が 15 + 34 × 3 = 117秒で、その2倍で速さが0点になる。
const result = createNurikabeResult(
  {
    elapsedMs: 130_000,
    seaErasureCount: 2,
    restartCount: 0,
    undoCount: 1,
    strokeCount: 40,
  },
  { seaCellCount: 34 },
);

describe("getNurikabeScoreCriteria", () => {
  test("正確さは消した海1マスごとの減点で、速さは塗る海のマスの数から決まる基準時間からの直線で説明すること", () => {
    const criteria = getNurikabeScoreCriteria(result);

    expect(criteria).toEqual([
      {
        label: "正確さ",
        description:
          "60点から、消した海1マスにつき5点を減らす。消した海は、塗った海を、押す・なぞる・「待った」・「盤面を戻す」で海でなくしたマス。同じマスを0.5秒以内に続けて押して、空白から島の印へ巡らせる途中の海は数えない。",
      },
      {
        label: "速さ",
        description:
          "基準時間01:57以内で40点、03:54以上で0点、その間は時間に応じて減らす。基準時間は盤面把握15秒 + 塗る海34マス × 3秒。",
      },
    ]);
  });
});
