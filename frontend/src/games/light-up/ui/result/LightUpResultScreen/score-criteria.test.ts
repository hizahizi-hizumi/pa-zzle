import { createLightUpResult } from "@/games/light-up/play/use-light-up-play";
import { getLightUpScoreCriteria } from "@/games/light-up/ui/result/LightUpResultScreen/score-criteria";

describe("getLightUpScoreCriteria", () => {
  const result = createLightUpResult(
    {
      elapsedMs: 60_000,
      removedBulbCount: 1,
      restartCount: 0,
      undoCount: 2,
      inputCount: 12,
    },
    { whiteCellCount: 28 },
  );

  test("正確さは外した電球・盤面を戻す・待ったの減点を言うこと", () => {
    const [accuracy] = getLightUpScoreCriteria(result);

    expect(accuracy?.description).toContain("外した電球1個につき5点");
    expect(accuracy?.description).toContain("「盤面を戻す」1回につき15点");
    expect(accuracy?.description).toContain("「待った」1回につき2点");
  });

  test("速さは白いマスの数から基準時間を求める式を言うこと", () => {
    const [, speed] = getLightUpScoreCriteria(result);

    expect(speed?.description).toContain("盤面把握10秒 + 白いマス28マス × 3秒");
  });
});
