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

/** 動きを減らす設定で、1本ずつ引く代わりに、輪になった盤面を見せておく間。 */
const GOAL_FINISHED_HOLD_MS = 1000;

type GoalPhase = "drawing" | "celebrating" | "settled";

const stageByPhase = {
  drawing: "playing",
  celebrating: "clearing",
  settled: "necklace",
} as const satisfies Record<GoalPhase, PearlLoopBoardStage>;

export function GoalPlayback() {
  const [phase, setPhase] = useState<GoalPhase>("drawing");
  const [drawnCount, setDrawnCount] = useState(0);
  // 盤面の演出は、同じ盤面なら続ける。描き直すたびに作り直すと、演出が始めに戻る。
  const figure = useMemo(() => createGoalFigure(drawnCount), [drawnCount]);

  useEffect(() => {
    if (phase !== "drawing") {
      return;
    }
    const drawsAtOnce = prefersReducedMotion();
    let shownCount = 0;
    let timer = window.setTimeout(drawNext, GOAL_START_HOLD_MS);

    function drawNext() {
      if (shownCount === goalThreadCount) {
        setPhase("celebrating");
        return;
      }
      shownCount = drawsAtOnce ? goalThreadCount : shownCount + 1;
      setDrawnCount(shownCount);
      timer = window.setTimeout(
        drawNext,
        drawsAtOnce ? GOAL_FINISHED_HOLD_MS : GOAL_THREAD_INTERVAL_MS,
      );
    }

    return () => window.clearTimeout(timer);
  }, [phase]);

  const finishCelebration = useCallback(() => setPhase("settled"), []);

  function skipToGoal() {
    setDrawnCount(goalThreadCount);
    setPhase("settled");
  }

  function replay() {
    setDrawnCount(0);
    setPhase("drawing");
  }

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
      skippable={phase !== "settled"}
      skipLabel="首飾りができた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={phase === "settled"}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_THREAD_INTERVAL_MS,
  GOAL_FINISHED_HOLD_MS,
};
