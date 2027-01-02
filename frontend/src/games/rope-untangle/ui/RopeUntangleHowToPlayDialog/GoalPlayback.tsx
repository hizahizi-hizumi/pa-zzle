import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { RopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { RopeUntangleClearAnimation } from "@/games/rope-untangle/ui/board/clear/RopeUntangleClearAnimation";
import {
  goalFigure,
  goalMoves,
  moveRopeUntangleFigure,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
const GOAL_MOVE_INTERVAL_MS = 800;

const goalMoveCount = goalMoves.length;

const goalFigures = listGoalFigures();

function listGoalFigures(): RopeUntangleArrangement[] {
  const figures = [goalFigure];
  for (const move of goalMoves) {
    figures.push(moveRopeUntangleFigure(figures.at(-1) ?? goalFigure, move));
  }
  return figures;
}

export function GoalPlayback() {
  const [moveCount, setMoveCount] = useState(0);
  const [settled, setSettled] = useState(false);
  const clearing = !settled && moveCount === goalMoveCount;

  useEffect(() => {
    if (settled || moveCount === goalMoveCount) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        if (prefersReducedMotion()) {
          setMoveCount(goalMoveCount);
          setSettled(true);
        } else {
          setMoveCount(moveCount + 1);
        }
      },
      moveCount === 0 ? GOAL_START_HOLD_MS : GOAL_MOVE_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [moveCount, settled]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    setMoveCount(goalMoveCount);
    setSettled(true);
  }

  function replay() {
    setMoveCount(0);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面">
          <RopeUntangleClearAnimation
            active={clearing}
            onComplete={finishClearing}
          >
            <HowToPlayFigure
              figure={goalFigures[moveCount] ?? goalFigure}
              size="goal"
            />
          </RopeUntangleClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="全部ほどけた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_MOVE_INTERVAL_MS };
