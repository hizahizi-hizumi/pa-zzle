import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import { LightUpClearAnimation } from "@/games/light-up/ui/board/clear/LightUpClearAnimation";
import {
  createGoalFigure,
  goalBulbCount,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 600;

const goalFigure = createGoalFigure(goalBulbCount);
const goalClearStepCount = listLightUpClearSteps(
  goalFigure.size,
  goalFigure.cells,
).stepCount;
const GOAL_PLACE_INTERVAL_MS = 380;

/**
 * 入口のゴールの盤面。暗い展示室に電球を1つずつ置き、床が照らされていく様子を見せ、全部照らしたら本番の完成演出でともす。
 * 動きを減らす設定では、照らし終えた姿から見せる。
 */
export function GoalPlayback() {
  const [settled, setSettled] = useState(prefersReducedMotion);
  const [placedCount, setPlacedCount] = useState(() =>
    settled ? goalBulbCount : 0,
  );
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = Array.from({ length: goalBulbCount }, (_, index) =>
      window.setTimeout(
        () => setPlacedCount(index + 1),
        GOAL_START_HOLD_MS + index * GOAL_PLACE_INTERVAL_MS,
      ),
    );
    timers.push(
      window.setTimeout(
        () => setCelebrating(true),
        GOAL_START_HOLD_MS + goalBulbCount * GOAL_PLACE_INTERVAL_MS,
      ),
    );
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  function skipToGoal() {
    setPlacedCount(goalBulbCount);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setPlacedCount(0);
    setCelebrating(false);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <LightUpClearAnimation
          active={celebrating}
          stepCount={goalClearStepCount}
          onComplete={finishCelebration}
        >
          <HowToPlayFigure
            figure={createGoalFigure(placedCount)}
            size="goal"
            label="ゴールの盤面"
          />
        </LightUpClearAnimation>
      }
      skippable={!settled}
      skipLabel="照らし終えた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={placedCount === goalBulbCount && settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS };
