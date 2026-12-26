import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { emptyMake24Formula } from "@/games/make-24/puzzle/formula";
import { FormulaBoard } from "@/games/make-24/ui/board/FormulaBoard";
import { FigureGround } from "@/games/make-24/ui/Make24HowToPlayDialog/FigureGround";
import {
  figureBoardAttributes,
  goalBoardClassName,
} from "@/games/make-24/ui/Make24HowToPlayDialog/figure-size";
import {
  goalFrames,
  goalNumbers,
} from "@/games/make-24/ui/Make24HowToPlayDialog/goal-frames";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
const GOAL_PRESS_INTERVAL_MS = 420;

const lastFrameIndex = goalFrames.length - 1;

function ignoreFigurePress() {}

export function GoalPlayback() {
  const [frameIndex, setFrameIndex] = useState(0);
  const settled = frameIndex === lastFrameIndex;

  const settle = useCallback(() => setFrameIndex(lastFrameIndex), []);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timer = prefersReducedMotion()
      ? window.setTimeout(settle, GOAL_START_HOLD_MS)
      : window.setTimeout(
          () => setFrameIndex(frameIndex + 1),
          frameIndex === 0 ? GOAL_START_HOLD_MS : GOAL_PRESS_INTERVAL_MS,
        );
    return () => window.clearTimeout(timer);
  }, [frameIndex, settled, settle]);

  return (
    <HowToPlayGoalFrame
      board={
        <div
          role="img"
          aria-label="ゴールの盤面"
          inert
          className="relative isolate p-4"
        >
          <div className="absolute inset-0 -z-10">
            <FigureGround />
          </div>
          <div {...figureBoardAttributes} className={goalBoardClassName}>
            <FormulaBoard
              label="ゴールの式"
              numbers={goalNumbers}
              formula={goalFrames[frameIndex] ?? emptyMake24Formula}
              cleared={settled}
              interactionDisabled
              caretBlinks={false}
              onInput={ignoreFigurePress}
            />
          </div>
        </div>
      }
      skippable={!settled}
      skipLabel="24ができた姿まで飛ばす"
      onSkip={settle}
      replayable={settled}
      onReplay={() => setFrameIndex(0)}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PRESS_INTERVAL_MS };
