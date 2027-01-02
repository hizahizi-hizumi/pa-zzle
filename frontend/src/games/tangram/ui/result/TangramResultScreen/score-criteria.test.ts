import { createTangramResult } from "@/games/tangram/play/use-tangram-play";
import { getTangramScoreCriteria } from "@/games/tangram/ui/result/TangramResultScreen/score-criteria";

describe("getTangramScoreCriteria", () => {
  const result = createTangramResult(
    { elapsedMs: 60_000, placeCount: 7, returnCount: 0, restartCount: 0 },
    { expectedMisplacementCount: 12 },
  );

  test("基準時間の決まり方と、減点しない操作を示すこと", () => {
    const [speed] = getTangramScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は、この問題で、途中まで埋まっても残りのピースが入らなくなる置き方の多さで決まる。",
    );
    expect(speed?.description).toContain(
      "ピースの置き直し・回した回数・裏返した回数・「盤面を戻す」では減点しない。",
    );
  });
});
