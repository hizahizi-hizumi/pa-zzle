import { createPackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import { getPackingPuzzleScoreCriteria } from "@/games/packing-puzzle/ui/result/PackingPuzzleResultScreen/score-criteria";

describe("getPackingPuzzleScoreCriteria", () => {
  const result = createPackingPuzzleResult(
    { elapsedMs: 60_000, placeCount: 5, returnCount: 0, restartCount: 0 },
    { pieceCount: 5, rotationCount: 8 },
  );

  test("基準時間の決まり方と、減点しない操作を示すこと", () => {
    const [speed] = getPackingPuzzleScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + ピース5個 × 10秒 + ピースを回す8回 × 0.5秒。",
    );
    expect(speed?.description).toContain(
      "ピースの置き直し・回した回数・「盤面を戻す」では減点しない。",
    );
  });
});
