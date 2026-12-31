import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import type { PearlLoopBoardStage } from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import {
  createGoalFigure,
  goalThreadCount,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

function renderBoard(drawnCount: number, stage: PearlLoopBoardStage) {
  return (
    <HowToPlayFigure
      figure={createGoalFigure(drawnCount)}
      label="ゴールの盤面"
      stage={stage}
    />
  );
}

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={renderBoard(0, "playing")}
      // 動きを減らす設定では、マスの点が急に消えると、輪がマスの上にできたことを見逃すので、マスの点を残した姿で見せる。
      goal={renderBoard(
        goalThreadCount,
        prefersReducedMotion() ? "finished-loop" : "completed",
      )}
      skipLabel="輪ができた姿まで飛ばす"
    />
  );
}
