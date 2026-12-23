import { createLoopPuzzleResult } from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import type { LoopPuzzleSolveWorkload } from "@/games/loop-puzzle/problem/problem";
import { getLoopPuzzleScoreCriteria } from "@/games/loop-puzzle/ui/result/LoopPuzzleResultScreen/score-criteria";

function createResult(workload: LoopPuzzleSolveWorkload) {
  return createLoopPuzzleResult(
    { elapsedMs: 60_000, restartCount: 1, undoCount: 2, inputCount: 12 },
    workload,
  );
}

describe("getLoopPuzzleScoreCriteria", () => {
  test("速さは、輪の柵・角や輪の形から決める所・先を読む所から基準時間を求める式を言うこと", () => {
    const [speed] = getLoopPuzzleScoreCriteria(
      createResult({
        lineCount: 40,
        basicStallCount: 3,
        lookaheadStallCount: 2,
      }),
    );

    expect(speed?.description).toContain(
      "盤面把握20秒 + 輪の柵40か所 × 1.5秒 + 角や輪の形から決める所3回 × 6秒 + 先を読む所2回 × 20秒",
    );
  });

  test.each([
    [
      "角や輪の形から決める所",
      { lineCount: 40, basicStallCount: 0, lookaheadStallCount: 2 },
    ],
    [
      "先を読む所",
      { lineCount: 40, basicStallCount: 3, lookaheadStallCount: 0 },
    ],
  ])("%s が無い問題では、その項を式に出さないこと", (label, workload) => {
    const [speed] = getLoopPuzzleScoreCriteria(createResult(workload));

    expect(speed?.description).not.toContain(label);
  });

  test("立て直し・×の付け外し・待った・盤面を戻すでは減点しないと言うこと", () => {
    const [speed] = getLoopPuzzleScoreCriteria(
      createResult({
        lineCount: 26,
        basicStallCount: 0,
        lookaheadStallCount: 0,
      }),
    );

    expect(speed?.description).toContain(
      "柵の立て直し・×の付け外し・「待った」・「盤面を戻す」では減点しない。",
    );
  });
});
