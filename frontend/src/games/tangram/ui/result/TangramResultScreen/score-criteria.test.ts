import { createTangramResult } from "@/games/tangram/play/use-tangram-play";
import { getTangramScoreCriteria } from "@/games/tangram/ui/result/TangramResultScreen/score-criteria";

describe("getTangramScoreCriteria", () => {
  const result = createTangramResult(
    { elapsedMs: 60_000, placeCount: 7, returnCount: 0, restartCount: 0 },
    { hiddenCornerCount: 12 },
  );

  test("基準時間の決まり方と、減点しない操作を示すこと", () => {
    const [speed] = getTangramScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握と7枚の操作30秒 + 影の輪郭に見えないピースの角12か所 × 8秒。式の数はこの問題で決まり、解き方では変わらない。",
    );
    expect(speed?.description).toContain(
      "ピースの置き直し・回した回数・裏返した回数・「盤面を戻す」では減点しない。",
    );
  });
});
