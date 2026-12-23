import { createTentsResult } from "@/games/tents/play/use-tents-play";
import { getTentsScoreCriteria } from "@/games/tents/ui/result/TentsResultScreen/score-criteria";

describe("getTentsScoreCriteria", () => {
  const result = createTentsResult(
    {
      elapsedMs: 60_000,
      removedTentCount: 1,
      restartCount: 1,
      undoCount: 2,
      inputCount: 12,
    },
    {
      treeCount: 9,
      basicRoundCount: 5,
      stallCount: 1,
      pairingStallCount: 1,
      combiningStallCount: 0,
    },
  );

  test("正確さは外したテントだけを減点し、数え方を言うこと", () => {
    const [accuracy] = getTentsScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "60点から、外したテント1個につき5点を減らす。",
    );
    expect(accuracy?.description).toContain(
      "テントを張ってほかのマスか「盤面を戻す」を押した後に消えたテントの数",
    );
  });

  test("速さは木の本数から基準時間を求める式を言うこと", () => {
    const [, speed] = getTentsScoreCriteria(result);

    expect(speed?.description).toContain("盤面把握10秒 + 木9本 × 10秒");
  });
});
