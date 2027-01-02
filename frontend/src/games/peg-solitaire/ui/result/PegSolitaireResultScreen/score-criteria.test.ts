import { createPegSolitaireResult } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { getPegSolitaireScoreCriteria } from "@/games/peg-solitaire/ui/result/PegSolitaireResultScreen/score-criteria";

function getDescriptions(workload: {
  pegCount: number;
  readPositionCount: number;
}) {
  return getPegSolitaireScoreCriteria(
    createPegSolitaireResult(
      {
        elapsedMs: 60_000,
        undoCount: 1,
        restartCount: 0,
        retractedJumpCount: 1,
      },
      workload,
    ),
  ).map(({ description }) => description);
}

describe("getPegSolitaireScoreCriteria", () => {
  test("安定性は、取り消した手だけを減点すること", () => {
    const [stability] = getDescriptions({
      pegCount: 10,
      readPositionCount: 21,
    });

    expect(stability).toBe(
      "70点から、取り消した手1手につき2.5点を減らす。取り消した手は、「待った」で取り消した手と、「盤面を戻す」でなくなった手。",
    );
  });

  test("速さは、跳ぶ回数と見比べる並びの数から基準時間を求める式を言うこと", () => {
    const [, speed] = getDescriptions({ pegCount: 10, readPositionCount: 21 });

    expect(speed).toContain(
      "基準時間は盤面把握20秒 + 跳ぶ回数9回 × 5秒 + 見比べる並び21種類 × 3秒。見比べる並びは、",
    );
  });

  test("間違いになる所の無い問題では、見比べる並びを言わないこと", () => {
    const [, speed] = getDescriptions({ pegCount: 7, readPositionCount: 0 });

    expect(speed).toMatch(/基準時間は盤面把握20秒 \+ 跳ぶ回数6回 × 5秒。$/);
  });
});
