import { createPipePuzzleResult } from "@/games/pipe-puzzle/play/use-pipe-puzzle-play";
import type { PipePuzzleSolveWorkload } from "@/games/pipe-puzzle/problem/problem";
import { getPipePuzzleScoreCriteria } from "@/games/pipe-puzzle/ui/result/PipePuzzleResultScreen/score-criteria";

function describeSpeed(workload: PipePuzzleSolveWorkload): string | undefined {
  const [speed] = getPipePuzzleScoreCriteria(
    createPipePuzzleResult(
      { elapsedMs: 60_000, turnCount: 52, restartCount: 1 },
      workload,
    ),
  );
  return speed?.description;
}

describe("getPipePuzzleScoreCriteria", () => {
  test("速さは、必要な回数と、先を確かめるパイプの数から基準時間を求める式を言うこと", () => {
    const description = describeSpeed({
      requiredTurnCount: 50,
      trialPipeCount: 5,
    });

    expect(description).toContain(
      "基準時間は盤面把握15秒 + 最初の向きから正しい向きまで回す50回 × 1.2秒 + 仮に向けて先を確かめるパイプ5本 × 4秒。",
    );
  });

  test("先を確かめる所の無い問題では、その項を式に出さないこと", () => {
    const description = describeSpeed({
      requiredTurnCount: 50,
      trialPipeCount: 0,
    });

    expect(description).not.toContain("仮に向けて");
  });

  test("余分に回した分・固定・盤面を戻すでは減点しないと言うこと", () => {
    const description = describeSpeed({
      requiredTurnCount: 50,
      trialPipeCount: 0,
    });

    expect(description).toContain(
      "余分に回した分・固定の付け外し・「盤面を戻す」では減点しない。",
    );
  });
});
