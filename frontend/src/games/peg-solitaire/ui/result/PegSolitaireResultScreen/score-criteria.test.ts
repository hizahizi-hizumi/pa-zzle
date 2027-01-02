import { createPegSolitaireResult } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { getPegSolitaireScoreCriteria } from "@/games/peg-solitaire/ui/result/PegSolitaireResultScreen/score-criteria";

describe("getPegSolitaireScoreCriteria", () => {
  const result = createPegSolitaireResult(
    {
      elapsedMs: 60_000,
      undoCount: 1,
      restartCount: 0,
      retractedJumpCount: 1,
    },
    { pegCount: 10, readPositionCount: 21 },
  );

  test("安定性は、取り消した手だけを減点すること", () => {
    const [stability] = getPegSolitaireScoreCriteria(result);

    expect(stability?.description).toBe(
      "60点から、取り消した手1手につき3点を減らす。取り消した手は、「待った」で取り消した手と、「盤面を戻す」でなくなった手。",
    );
  });

  test("速さは、跳ぶ回数と見比べる並びの数から基準時間を求める式を言うこと", () => {
    const [, speed] = getPegSolitaireScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 跳ぶ回数9回 × 3秒 + 見比べる並び21種類 × 3秒。",
    );
  });
});
