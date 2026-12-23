import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { NumberSnakeClearAnimation } from "@/games/number-snake/ui/board/clear/NumberSnakeClearAnimation";
import {
  createGoalFigure,
  goalPlacementCount,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 600;
const GOAL_PLACE_INTERVAL_MS = 420;

export function GoalPlayback() {
  const [settled, setSettled] = useState(false);
  const [placedCount, setPlacedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);

  const showGoal = useCallback(() => {
    setPlacedCount(goalPlacementCount);
    setCelebrating(false);
    setSettled(true);
  }, []);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = prefersReducedMotion()
      ? [window.setTimeout(showGoal, GOAL_START_HOLD_MS)]
      : [
          ...Array.from({ length: goalPlacementCount }, (_, index) =>
            window.setTimeout(
              () => setPlacedCount(index + 1),
              GOAL_START_HOLD_MS + index * GOAL_PLACE_INTERVAL_MS,
            ),
          ),
          window.setTimeout(
            () => setCelebrating(true),
            GOAL_START_HOLD_MS + goalPlacementCount * GOAL_PLACE_INTERVAL_MS,
          ),
        ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled, showGoal]);

  function replay() {
    setPlacedCount(0);
    setCelebrating(false);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <NumberSnakeClearAnimation active={celebrating} onComplete={showGoal}>
          <HowToPlayFigure
            figure={createGoalFigure(placedCount)}
            size="goal"
            label="ゴールの盤面"
          />
        </NumberSnakeClearAnimation>
      }
      skippable={!settled}
      skipLabel="つなぎ終えた姿まで飛ばす"
      onSkip={showGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS };
