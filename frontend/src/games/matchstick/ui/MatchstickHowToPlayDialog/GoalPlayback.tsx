import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { MatchstickClearAnimation } from "@/games/matchstick/ui/board/clear/MatchstickClearAnimation";
import {
  goalExample,
  listSolvingFigures,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_STEP_INTERVAL_MS = 900;

const startFigure = { board: goalExample.puzzle.startBoard, liftedStick: null };
const goalFigures = listSolvingFigures(goalExample);
const lastFigureIndex = goalFigures.length - 1;

export function GoalPlayback() {
  const [figureIndex, setFigureIndex] = useState(0);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (figureIndex === lastFigureIndex) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (prefersReducedMotion()) {
        setFigureIndex(lastFigureIndex);
        setSettled(true);
      } else {
        setFigureIndex(figureIndex + 1);
      }
    }, GOAL_STEP_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [figureIndex]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    setFigureIndex(lastFigureIndex);
    setSettled(true);
  }

  function replay() {
    setFigureIndex(0);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面">
          <MatchstickClearAnimation
            active={!settled && figureIndex === lastFigureIndex}
            onComplete={finishClearing}
          >
            <HowToPlayFigure
              puzzle={goalExample.puzzle}
              figure={goalFigures[figureIndex] ?? startFigure}
              size="goal"
            />
          </MatchstickClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="正しい式になった姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_STEP_INTERVAL_MS, goalFigures };
