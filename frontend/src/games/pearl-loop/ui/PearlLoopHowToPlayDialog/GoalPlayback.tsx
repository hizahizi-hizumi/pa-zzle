import { useCallback, useEffect, useMemo, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { PearlLoopBoardStage } from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import {
  createGoalFigure,
  goalThreadCount,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 600;
const GOAL_THREAD_INTERVAL_MS = 160;

/** `finished` は、輪になった盤面のまま見せ終えること。`settled` は、マスの点と縁取りを消して見せ終えること。 */
type GoalPhase = "drawing" | "celebrating" | "finished" | "settled";

const stageByPhase = {
  drawing: "playing",
  celebrating: "clearing",
  finished: "finished-loop",
  settled: "completed",
} as const satisfies Record<GoalPhase, PearlLoopBoardStage>;

/** 動きを減らす設定では、マスの点が急に消えると、輪がマスの上にできたことを見逃すので、マスの点を消した姿にはしない。 */
function chooseLastPhase(): GoalPhase {
  return prefersReducedMotion() ? "finished" : "settled";
}

export function GoalPlayback() {
  const [phase, setPhase] = useState<GoalPhase>("drawing");
  const [drawnCount, setDrawnCount] = useState(0);
  // 盤面の演出は、同じ盤面なら続ける。描き直すたびに作り直すと、演出が始めに戻る。
  const figure = useMemo(() => createGoalFigure(drawnCount), [drawnCount]);

  const skipToGoal = useCallback(() => {
    setDrawnCount(goalThreadCount);
    setPhase(chooseLastPhase());
  }, []);

  useEffect(() => {
    if (phase !== "drawing") {
      return;
    }
    if (prefersReducedMotion()) {
      const timer = window.setTimeout(skipToGoal, GOAL_START_HOLD_MS);
      return () => window.clearTimeout(timer);
    }
    let shownCount = 0;
    let timer = window.setTimeout(drawNext, GOAL_START_HOLD_MS);

    function drawNext() {
      if (shownCount === goalThreadCount) {
        setPhase("celebrating");
        return;
      }
      shownCount += 1;
      setDrawnCount(shownCount);
      timer = window.setTimeout(drawNext, GOAL_THREAD_INTERVAL_MS);
    }

    return () => window.clearTimeout(timer);
  }, [phase, skipToGoal]);

  const finishCelebration = useCallback(() => setPhase("settled"), []);

  function replay() {
    setDrawnCount(0);
    setPhase("drawing");
  }

  const ended = phase === "finished" || phase === "settled";
  return (
    <HowToPlayGoalFrame
      board={
        <HowToPlayFigure
          figure={figure}
          label="ゴールの盤面"
          stage={stageByPhase[phase]}
          onClearAnimationComplete={finishCelebration}
        />
      }
      skippable={!ended}
      skipLabel="輪ができた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={ended}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_THREAD_INTERVAL_MS,
};
