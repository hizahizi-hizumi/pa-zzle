import { useCallback, useEffect, useMemo, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import { createLightUpCellViews } from "@/games/light-up/session/session";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import { LightUpClearAnimation } from "@/games/light-up/ui/board/clear/LightUpClearAnimation";
import {
  createGoalFigure,
  goalBulbCells,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 600;
const GOAL_PLACE_INTERVAL_MS = 380;

const goalBulbCount = goalBulbCells.length;
const goalFigure = createGoalFigure(goalBulbCount);
const goalClearStepCount = listLightUpClearSteps(
  goalFigure.board.size,
  createLightUpCellViews(goalFigure.board, goalFigure.placements),
).stepCount;

function createPlacedOperation(count: number): LightUpOperation | null {
  const cellIndex = goalBulbCells[count - 1];
  return cellIndex === undefined
    ? null
    : { id: count, type: "bulb-lit", cellIndex };
}

export function GoalPlayback() {
  const [settled, setSettled] = useState(false);
  const [placedCount, setPlacedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = prefersReducedMotion()
      ? [
          window.setTimeout(() => {
            setPlacedCount(goalBulbCount);
            setSettled(true);
          }, GOAL_START_HOLD_MS),
        ]
      : [
          ...Array.from({ length: goalBulbCount }, (_, index) =>
            window.setTimeout(
              () => setPlacedCount(index + 1),
              GOAL_START_HOLD_MS + index * GOAL_PLACE_INTERVAL_MS,
            ),
          ),
          window.setTimeout(
            () => setCelebrating(true),
            GOAL_START_HOLD_MS + goalBulbCount * GOAL_PLACE_INTERVAL_MS,
          ),
        ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled]);

  // 完成演出を始めるなどで描き直しても最後のカメラの動きを流し直さないよう、置いた数が変わるときだけ作る。
  const figure = useMemo(() => createGoalFigure(placedCount), [placedCount]);
  const operation = useMemo(
    () => (settled ? null : createPlacedOperation(placedCount)),
    [settled, placedCount],
  );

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
        <div className="p-2">
          <LightUpClearAnimation
            active={celebrating}
            stepCount={goalClearStepCount}
            onComplete={finishCelebration}
          >
            <HowToPlayFigure
              figure={figure}
              size="goal"
              label="ゴールの盤面"
              operation={operation}
              completed={celebrating || settled}
            />
          </LightUpClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="映し終えた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={placedCount === goalBulbCount && settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS };
