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
      "70点から、取り消した手1手につき2.5点を減らす。「待った」は1手、「盤面を戻す」は最初の並びまで戻した手をすべて数える。",
    );
  });

  test("速さは、跳ぶ回数と考える並びの数から基準時間を求める式を言うこと", () => {
    const [, speed] = getDescriptions({ pegCount: 10, readPositionCount: 21 });

    expect(speed).toContain(
      "基準時間は盤面把握20秒 + 跳ぶ回数9回 × 5秒 + 考える並び21種類 × 3秒。考える並びは、",
    );
  });

  test("考える並びが多い問題では、80種類を超えた分を分けて言うこと", () => {
    const [, speed] = getDescriptions({ pegCount: 10, readPositionCount: 201 });

    expect(speed).toContain(
      "考える並び80種類 × 3秒 + 80種類を超えた分121種類 × 0.5秒。考える並びは、",
    );
  });

  test("間違いになる所の無い問題では、考える並びを言わないこと", () => {
    const [, speed] = getDescriptions({ pegCount: 7, readPositionCount: 0 });

    expect(speed).toMatch(/基準時間は盤面把握20秒 \+ 跳ぶ回数6回 × 5秒。$/);
  });
});
