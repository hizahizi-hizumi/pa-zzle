import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { PipePuzzleClearAnimation } from "@/games/pipe-puzzle/ui/board/clear/PipePuzzleClearAnimation";
import {
  goalFigure,
  goalPresses,
  type PipePuzzleFigureState,
  pressPipePuzzleFigure,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
const GOAL_PRESS_INTERVAL_MS = 800;

const goalPressCount = goalPresses.length;

function listGoalFigures(): PipePuzzleFigureState[] {
  const figures = [goalFigure];
  for (const press of goalPresses) {
    figures.push(pressPipePuzzleFigure(figures.at(-1) ?? goalFigure, press));
  }
  return figures;
}

const goalFigures = listGoalFigures();

export function GoalPlayback() {
  const [pressCount, setPressCount] = useState(0);
  const [settled, setSettled] = useState(false);
  const [jumpCount, setJumpCount] = useState(0);
  const solved = pressCount === goalPressCount;
  const figure = goalFigures[pressCount] ?? goalFigure;

  useEffect(() => {
    if (settled || solved) {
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
  }, [pressCount, settled, solved]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    setPressCount(goalPressCount);
    setSettled(true);
    setJumpCount((count) => count + 1);
  }

  function replay() {
    setPressCount(0);
    setSettled(false);
    setJumpCount((count) => count + 1);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面">
          <HowToPlayFigure
            // 離れた盤面へ替えるときに、全部のパイプを回す動きと、前の盤面の水の色を残さない。
            key={jumpCount}
            figure={figure}
            size="goal"
            solved={solved}
            renderAroundBoard={(board) => (
              <PipePuzzleClearAnimation
                solved={solved}
                clearing={solved && !settled}
                board={figure.board}
                turns={figure.boardState.turns}
                onComplete={finishClearing}
              >
                {board}
              </PipePuzzleClearAnimation>
            )}
          />
        </div>
      }
      skippable={!settled}
      skipLabel="全部に水が届いた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_PRESS_INTERVAL_MS,
  goalPressCount,
};
