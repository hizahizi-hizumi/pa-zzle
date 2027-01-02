import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import {
  getTsumeReversiPassedSide,
  getTsumeReversiSessionPhase,
} from "@/games/tsume-reversi/session/session";
import {
  placeTsumeReversiUntimedStone,
  playTsumeReversiUntimedWhiteMove,
  startTsumeReversiUntimedPlay,
  type TsumeReversiUntimedPlay,
} from "@/games/tsume-reversi/session/untimed-play";
import { TsumeReversiClearAnimation } from "@/games/tsume-reversi/ui/board/clear/TsumeReversiClearAnimation";
import { goalStart } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
/** 裏返りと、休みの白の揺れを見届けてから、次の手を打つ。 */
const GOAL_MOVE_INTERVAL_MS = 1000;

function listGoalFigures(): TsumeReversiUntimedPlay[] {
  const figures = [startTsumeReversiUntimedPlay(goalStart.board)];
  for (const cellIndex of goalStart.blackCellIndices) {
    let figure = placeTsumeReversiUntimedStone(figures.at(-1)!, cellIndex);
    figures.push(figure);
    while (getTsumeReversiSessionPhase(figure.session) === "white") {
      figure = playTsumeReversiUntimedWhiteMove(figure);
      figures.push(figure);
    }
  }
  return figures;
}

const goalFigures = listGoalFigures();
const lastFigureIndex = goalFigures.length - 1;

export function GoalPlayback() {
  const [figureIndex, setFigureIndex] = useState(0);
  const [settled, setSettled] = useState(false);
  const clearing = !settled && figureIndex === lastFigureIndex;
  const { session, operation } = goalFigures[figureIndex]!;

  useEffect(() => {
    if (settled || figureIndex === lastFigureIndex) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        if (prefersReducedMotion()) {
          setFigureIndex(lastFigureIndex);
          setSettled(true);
        } else {
          setFigureIndex(figureIndex + 1);
        }
      },
      figureIndex === 0 ? GOAL_START_HOLD_MS : GOAL_MOVE_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [figureIndex, settled]);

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
          <TsumeReversiClearAnimation
            active={clearing}
            lastMove={session.lastPlacement}
            onComplete={finishClearing}
          >
            <HowToPlayFigure
              board={session.puzzleState}
              size="goal"
              lastPlacedCellIndex={session.lastPlacement?.cellIndex ?? null}
              operation={settled ? null : operation}
              passedSide={getTsumeReversiPassedSide(session)}
            />
          </TsumeReversiClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="全部黒になった姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_MOVE_INTERVAL_MS,
  goalFigures,
};
