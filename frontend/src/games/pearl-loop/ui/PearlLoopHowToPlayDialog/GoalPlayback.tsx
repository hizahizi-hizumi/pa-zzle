import { useCallback, useEffect, useState } from "react";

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

type GoalPhase = "drawing" | "celebrating" | "settled";

const stageByPhase = {
  drawing: "playing",
  celebrating: "clearing",
  settled: "necklace",
} as const satisfies Record<GoalPhase, PearlLoopBoardStage>;

export function GoalPlayback() {
  const [phase, setPhase] = useState<GoalPhase>("drawing");
  const [drawnCount, setDrawnCount] = useState(0);

  useEffect(() => {
    if (phase !== "drawing") {
      return;
    }
    const drawsAtOnce = prefersReducedMotion();
    let shownCount = 0;
    let timer = window.setTimeout(drawNext, GOAL_START_HOLD_MS);

    function drawNext() {
      shownCount = drawsAtOnce ? goalThreadCount : shownCount + 1;
      setDrawnCount(shownCount);
      if (shownCount === goalThreadCount) {
        setPhase("celebrating");
        return;
      }
      timer = window.setTimeout(drawNext, GOAL_THREAD_INTERVAL_MS);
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
          figure={createGoalFigure(drawnCount)}
          size="goal"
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
