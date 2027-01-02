import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { operatePegSolitaireBoard } from "@/games/peg-solitaire/puzzle/board-operation";
import { PegSolitaireClearAnimation } from "@/games/peg-solitaire/ui/board/clear/PegSolitaireClearAnimation";
import {
  goalActions,
  goalFigure,
  type PegSolitaireFigure,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
const GOAL_JUMP_INTERVAL_MS = 800;

type GoalScene = {
  figure: PegSolitaireFigure;
  operation: PegSolitaireOperation | null;
};

const goalScenes = listGoalScenes();
const goalJumpCount = goalScenes.length - 1;

function listGoalScenes(): readonly GoalScene[] {
  const scenes: GoalScene[] = [{ figure: goalFigure, operation: null }];
  for (const [id, action] of goalActions.entries()) {
    const { board, state } = scenes.at(-1)!.figure;
    const change = operatePegSolitaireBoard(board, state, action);
    if (change !== null) {
      scenes.push({
        figure: { board, state: change.state },
        operation: { id, ...change.operation },
      });
    }
  }
  return scenes;
}

export function GoalPlayback() {
  const [jumpCount, setJumpCount] = useState(0);
  const [settled, setSettled] = useState(false);
  const clearing = !settled && jumpCount === goalJumpCount;
  const { figure, operation } = goalScenes[jumpCount]!;

  useEffect(() => {
    if (settled || jumpCount === goalJumpCount) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        if (prefersReducedMotion()) {
          setJumpCount(goalJumpCount);
          setSettled(true);
        } else {
          setJumpCount(jumpCount + 1);
        }
      },
      jumpCount === 0 ? GOAL_START_HOLD_MS : GOAL_JUMP_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [jumpCount, settled]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    setJumpCount(goalJumpCount);
    setSettled(true);
  }

  function replay() {
    setJumpCount(0);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面">
          <PegSolitaireClearAnimation
            active={clearing}
            onComplete={finishClearing}
          >
            <HowToPlayFigure
              figure={figure}
              size="goal"
              operation={settled ? null : operation}
            />
          </PegSolitaireClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="最後の1つになった姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_JUMP_INTERVAL_MS,
  goalJumpCount,
};
