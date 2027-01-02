import { createRopeUntangleResult } from "@/games/rope-untangle/play/use-rope-untangle-play";
import { getRopeUntangleScoreCriteria } from "@/games/rope-untangle/ui/result/RopeUntangleResultScreen/score-criteria";

describe("getRopeUntangleScoreCriteria", () => {
  const result = createRopeUntangleResult(
    {
      elapsedMs: 60_000,
      moveCount: 9,
      completionMoveCount: 7,
      undoCount: 2,
      restartCount: 0,
    },
    { minimumMoveCount: 6, lookaheadMoveCount: 3, setAsideMoveCount: 2 },
  );

  test("効率は、最短の手数で満点になり、取り消した手も数えることを言うこと", () => {
    const [efficiency] = getRopeUntangleScoreCriteria(result);

    expect(efficiency?.description).toContain("最短の6手で80点。");
    expect(efficiency?.description).toContain("16手で40点。");
    expect(efficiency?.description).toContain("「待った」で取り消した手");
  });

  test("速さは、最短の手数と読みの量から基準時間を求める式を言うこと", () => {
    const [, speed] = getRopeUntangleScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面を読む10秒 + 最短6手 × 8秒 + じゃまなロープをどける前に考えておく先の手6手 × 3秒。",
    );
  });

  test("どける手の要らない問題では、読みの項を出さないこと", () => {
    const [, speed] = getRopeUntangleScoreCriteria({
      ...result,
      workload: {
        minimumMoveCount: 3,
        lookaheadMoveCount: 1,
        setAsideMoveCount: 0,
      },
    });

    expect(speed?.description).toContain(
      "基準時間は盤面を読む10秒 + 最短3手 × 8秒。",
    );
  });
});
