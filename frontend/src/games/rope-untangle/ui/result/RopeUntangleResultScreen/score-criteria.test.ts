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
    { minimumMoveCount: 6 },
  );

  test("効率は、最短の手数で満点になり、取り消した手も数えることを言うこと", () => {
    const [efficiency] = getRopeUntangleScoreCriteria(result);

    expect(efficiency?.description).toContain("最短の6手で70点。");
    expect(efficiency?.description).toContain("18手で35点。");
    expect(efficiency?.description).toContain("「待った」で取り消した手");
  });

  test("速さは、最短の手数から基準時間を求める式を言うこと", () => {
    const [, speed] = getRopeUntangleScoreCriteria(result);

    expect(speed?.description).toContain(
      "基準時間は盤面を読む15秒 + 最短6手 × 15秒。",
    );
  });
});
