import { createPackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import { getPackingPuzzleScoreCriteria } from "@/games/packing-puzzle/ui/result/PackingPuzzleResultScreen/score-criteria";

describe("getPackingPuzzleScoreCriteria", () => {
  const performance = {
    elapsedMs: 60_000,
    placeCount: 5,
    returnCount: 0,
    restartCount: 0,
  };
  const result = createPackingPuzzleResult(performance, {
    pieceCount: 5,
    rotationCount: 8,
    lookaheadStepCount: 1,
    imaginedPlacementCount: 4,
  });

  test("基準時間の決まり方と、減点しない操作を示すこと", () => {
    const [speed] = getPackingPuzzleScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + ピース5個 × 4秒 + 答えの向きまで回す8回 × 1秒 + 見ただけでは入るピースが決まらない1か所 × 15秒 + 頭の中でピースを当ててみる4回 × 1秒。式の数はこの問題で決まり、解き方では変わらない。",
    );
    expect(speed?.description).toContain(
      "ピースの置き直し・回した回数・「盤面を戻す」では減点しない。",
    );
  });

  test("見ただけで全部のピースが決まる問題では、読みの量を示さないこと", () => {
    const [speed] = getPackingPuzzleScoreCriteria(
      createPackingPuzzleResult(performance, {
        pieceCount: 4,
        rotationCount: 5,
        lookaheadStepCount: 0,
        imaginedPlacementCount: 0,
      }),
    );

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + ピース4個 × 4秒 + 答えの向きまで回す5回 × 1秒。",
    );
  });
});
