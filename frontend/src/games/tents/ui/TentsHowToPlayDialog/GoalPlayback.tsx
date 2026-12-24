import { useCallback, useEffect, useMemo, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { createTentsOperation } from "@/games/tents/play/use-tents-play";
import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";
import { TentsClearAnimation } from "@/games/tents/ui/board/clear/TentsClearAnimation";
import {
  createGoalFigure,
  goalTentCount,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 600;
const GOAL_PITCH_INTERVAL_MS = 420;

export function GoalPlayback() {
  const [settled, setSettled] = useState(false);
  const [pitchedCount, setPitchedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = prefersReducedMotion()
      ? [
          window.setTimeout(() => {
            setPitchedCount(goalTentCount);
            setSettled(true);
          }, GOAL_START_HOLD_MS),
        ]
      : [
          ...Array.from({ length: goalTentCount }, (_, index) =>
            window.setTimeout(
              () => setPitchedCount(index + 1),
              GOAL_START_HOLD_MS + index * GOAL_PITCH_INTERVAL_MS,
            ),
          ),
          window.setTimeout(
            () => setCelebrating(true),
            GOAL_START_HOLD_MS + goalTentCount * GOAL_PITCH_INTERVAL_MS,
          ),
        ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled]);

  const figure = useMemo(() => createGoalFigure(pitchedCount), [pitchedCount]);

  // 飛ばしたときと動きを減らす設定では、張る動きを流さずに完成の姿を見せる。
  const operation = useMemo(
    () =>
      settled || pitchedCount === 0
        ? null
        : createTentsOperation(
            pitchedCount,
            createGoalFigure(pitchedCount - 1).placements,
            createGoalFigure(pitchedCount).placements,
          ),
    [settled, pitchedCount],
  );

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  function skipToGoal() {
    setPitchedCount(goalTentCount);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setPitchedCount(0);
    setCelebrating(false);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <TentsClearAnimation
          active={celebrating}
          stepCount={getTentsClearStepCount(goalTentCount)}
          onComplete={finishCelebration}
        >
          <HowToPlayFigure
            figure={figure}
            size="goal"
            lineNumbers="shown"
            operation={operation}
            label="ゴールの盤面"
            completed={celebrating || settled}
          />
        </TentsClearAnimation>
      }
      skippable={!settled}
      skipLabel="全部張った姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PITCH_INTERVAL_MS };
