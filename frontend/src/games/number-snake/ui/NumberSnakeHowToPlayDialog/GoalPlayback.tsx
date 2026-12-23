import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { NumberSnakeClearAnimation } from "@/games/number-snake/ui/board/clear/NumberSnakeClearAnimation";
import {
  createGoalFigure,
  goalPlacementCount,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import { GoalFigure } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/GoalPlayback/GoalFigure";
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
              () => {
                setPlacedCount(index + 1);
                // 完成した盤面の明るい線を先に見せないよう、本番と同じく、最後の数字を置くのと同時に始める。
                setCelebrating(index + 1 === goalPlacementCount);
              },
              GOAL_START_HOLD_MS + index * GOAL_PLACE_INTERVAL_MS,
            ),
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
          <GoalFigure figure={createGoalFigure(placedCount)} />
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
