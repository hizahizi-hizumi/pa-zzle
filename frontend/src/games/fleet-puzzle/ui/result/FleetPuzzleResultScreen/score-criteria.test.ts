import { createFleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { getFleetPuzzleScoreCriteria } from "@/games/fleet-puzzle/ui/result/FleetPuzzleResultScreen/score-criteria";

const performance = {
  elapsedMs: 60_000,
  retractedShipCount: 1,
  restartCount: 1,
  undoCount: 2,
  inputCount: 12,
};

describe("getFleetPuzzleScoreCriteria", () => {
  const [accuracy, speed] = getFleetPuzzleScoreCriteria(
    createFleetPuzzleResult(performance, {
      hiddenCellCount: 96,
      stallCount: 10,
      fleetReadingCount: 6,
      lookaheadCount: 6,
      deepLookaheadCount: 2,
    }),
  );

  test("置き直しで減る点と、待った・盤面を戻すで消えた船の数え方を言うこと", () => {
    expect(accuracy?.description).toContain(
      "60点から、置き直し1回につき3点を減らす。",
    );
    expect(accuracy?.description).toContain(
      "「待った」で消えた船も同じに数え、「盤面を戻す」では置いてすぐの船も数える。",
    );
  });

  test("基準時間を求める式を言うこと", () => {
    expect(speed?.description).toContain(
      "基準時間は盤面把握10秒 + 最初は見えていないマス96マス × 1.5秒 + 形と一覧の残りの船まで考える所4回 × 5秒 + 1手先まで考える所4回 × 20秒 + 2手先まで考える所2回 × 35秒。",
    );
  });

  test("要らない読みを式に出さないこと", () => {
    const [, speedWithoutLookahead] = getFleetPuzzleScoreCriteria(
      createFleetPuzzleResult(performance, {
        hiddenCellCount: 34,
        stallCount: 2,
        fleetReadingCount: 1,
        lookaheadCount: 0,
        deepLookaheadCount: 0,
      }),
    );

    expect(speedWithoutLookahead?.description).not.toContain(
      "手先まで考える所",
    );
  });
});
