import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { LightsOffClearAnimation } from "@/games/lights-off/ui/board/clear/LightsOffClearAnimation";
import {
  goalFigure,
  goalPressedCells,
  type LightsOffFigureState,
  pressLightsOffFigure,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
const GOAL_PRESS_INTERVAL_MS = 800;

const goalPressCount = goalPressedCells.length;

const goalFigures = listGoalFigures();

function listGoalFigures(): LightsOffFigureState[] {
  const figures = [goalFigure];
  for (const cellIndex of goalPressedCells) {
    figures.push(pressLightsOffFigure(figures.at(-1) ?? goalFigure, cellIndex));
  }
  return figures;
}

const goalOperations: readonly LightsOffOperation[] = goalPressedCells.map(
  (cellIndex, index) => ({ id: index + 1, cellIndex }),
);

export function GoalPlayback() {
  const [pressCount, setPressCount] = useState(0);
  const [settled, setSettled] = useState(false);
  const clearing = !settled && pressCount === goalPressCount;
  const operation = settled ? null : (goalOperations[pressCount - 1] ?? null);

  useEffect(() => {
    if (settled || pressCount === goalPressCount) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        if (prefersReducedMotion()) {
          setPressCount(goalPressCount);
          setSettled(true);
        } else {
          setPressCount(pressCount + 1);
        }
      },
      pressCount === 0 ? GOAL_START_HOLD_MS : GOAL_PRESS_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [pressCount, settled]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    setPressCount(goalPressCount);
    setSettled(true);
  }

  function replay() {
    setPressCount(0);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面">
          <LightsOffClearAnimation
            active={clearing}
            size={goalFigure.board.size}
            lastPressedCellIndex={operation?.cellIndex ?? null}
            onComplete={finishClearing}
          >
            <HowToPlayFigure
              figure={goalFigures[pressCount] ?? goalFigure}
              size="goal"
              operation={operation}
            />
          </LightsOffClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="全部消えた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_PRESS_INTERVAL_MS,
  goalFigures,
};
