import { createTentsResult } from "@/games/tents/play/use-tents-play";
import { getTentsScoreCriteria } from "@/games/tents/ui/result/TentsResultScreen/score-criteria";

describe("getTentsScoreCriteria", () => {
  const result = createTentsResult(
    {
      elapsedMs: 60_000,
      removedTentCount: 1,
      alreadyPitchedRemovedTentCount: 0,
      restartCount: 1,
      undoCount: 2,
      inputCount: 12,
    },
    {
      treeCount: 9,
      basicRoundCount: 5,
      stallCount: 1,
      combiningStallCount: 0,
    },
  );

  test("正確さは外したテントだけを減点し、数え方を言うこと", () => {
    const [accuracy] = getTentsScoreCriteria(result);

    expect(accuracy?.description).toContain(
      "60点から、外したテント1個につき5点、5点を引いた時に張ってあったテントは1個につき1点を減らす。",
    );
    expect(accuracy?.description).toContain(
      "テントを張ってほかのマスを触った後に外すと数え、触る前なら数えない。「待った」で消しても同じ。",
    );
    expect(accuracy?.description).toContain(
      "「盤面を戻す」では触る前のテントも数える。",
    );
  });

  test("速さは木の本数と読む所から基準時間を求める式を言い、無い項を出さないこと", () => {
    const [, speed] = getTentsScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 木9本 × 5秒 + 決められる所を探し直す5回 × 3秒 + 木のまわりを読む所1回 × 15秒。",
    );
  });
});
