import { useCallback, useEffect, useState } from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { NumberPyramidClearAnimation } from "@/games/number-pyramid/ui/board/clear/NumberPyramidClearAnimation";
import { ExampleBoard } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/ExampleBoard";
import { goalFrames } from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
/** 入れた数から、次に決まるマスを見つけられる間。 */
const GOAL_ENTER_INTERVAL_MS = 900;

const firstFrame = goalFrames[0]!;
const lastFrameIndex = goalFrames.length - 1;
const { baseSize } = firstFrame.problem.clues;

/** 盤のまわりに見せる背景の、左右と上下それぞれの余白の合計。 */
const GROUND_PADDING = "1.5rem";
const goalCellSize = `min(100cqw - ${GROUND_PADDING}, var(--how-to-play-goal-board-max, 100cqw) - ${GROUND_PADDING}, 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px) - ${GROUND_PADDING}) / ${baseSize}`;

export function GoalPlayback() {
  const [frameIndex, setFrameIndex] = useState(0);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (frameIndex === lastFrameIndex) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        setFrameIndex(prefersReducedMotion() ? lastFrameIndex : frameIndex + 1),
      frameIndex === 0 ? GOAL_START_HOLD_MS : GOAL_ENTER_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [frameIndex]);

  const settle = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    setFrameIndex(lastFrameIndex);
    setSettled(true);
  }

  function replay() {
    setFrameIndex(0);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面" className="p-3">
          <div aria-hidden="true" inert>
            <NumberPyramidClearAnimation
              active={frameIndex === lastFrameIndex && !settled}
              baseSize={baseSize}
              fillsSums
              onComplete={settle}
            >
              <ExampleBoard
                session={goalFrames[frameIndex] ?? firstFrame}
                cellSize={goalCellSize}
              />
            </NumberPyramidClearAnimation>
          </div>
        </div>
      }
      skippable={!settled}
      skipLabel="埋め終えた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_ENTER_INTERVAL_MS };
