import { createFleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { getFleetPuzzleScoreCriteria } from "@/games/fleet-puzzle/ui/result/FleetPuzzleResultScreen/score-criteria";

describe("getFleetPuzzleScoreCriteria", () => {
  const result = createFleetPuzzleResult(
    { elapsedMs: 60_000, restartCount: 1, undoCount: 2, inputCount: 12 },
    {
      hiddenCellCount: 34,
      stallCount: 2,
      fleetReadingCount: 1,
      lookaheadCount: 0,
      deepLookaheadCount: 0,
    },
  );

  test("基準時間を求める式と、減点しないことを言うこと", () => {
    const [speed] = getFleetPuzzleScoreCriteria(result);

    expect(speed?.description).toContain(
      "盤面把握10秒 + 最初は見えていないマス34マス × 2秒",
    );
    expect(speed?.description).toContain(
      "「待った」・「盤面を戻す」・海の付け方では減点しない。",
    );
  });
});
