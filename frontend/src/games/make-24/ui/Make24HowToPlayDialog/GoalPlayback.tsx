import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { Make24Ground } from "@/games/make-24/ui/Make24Ground";
import {
  GOAL_GROUND_PADDING_PX,
  goalBoardStyle,
  goalBoardWidthClassName,
} from "@/games/make-24/ui/Make24HowToPlayDialog/figure-size";
import { goalFrames } from "@/games/make-24/ui/Make24HowToPlayDialog/goal-frames";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;
const GOAL_PRESS_INTERVAL_MS = 420;
/** 合わさった後、できた数を読んでから次を押すまでに足す時間。 */
const GOAL_COMBINED_HOLD_MS = 500;

const lastFrameIndex = goalFrames.length - 1;

function listGoalFrameStartTimes(): number[] {
  const startTimes = [0];
  let startMs = GOAL_START_HOLD_MS;
  for (let index = 1; index < goalFrames.length; index += 1) {
    startTimes.push(startMs);
    const combined =
      goalFrames[index]?.operation !== goalFrames[index - 1]?.operation;
    startMs += GOAL_PRESS_INTERVAL_MS + (combined ? GOAL_COMBINED_HOLD_MS : 0);
  }
  return startTimes;
}

/** 各姿を見せ始める時刻。 */
const goalFrameStartTimes = listGoalFrameStartTimes();

function ignoreFigurePress() {}

export function GoalPlayback() {
  const [frameIndex, setFrameIndex] = useState(0);
  const [settled, setSettled] = useState(false);
  const { cards, selection, operation } =
    goalFrames[frameIndex] ?? goalFrames[0]!;
  const solved = isMake24Solved(cards);

  const settle = useCallback(() => {
    setFrameIndex(lastFrameIndex);
    setSettled(true);
  }, []);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = prefersReducedMotion()
      ? [window.setTimeout(settle, GOAL_START_HOLD_MS)]
      : goalFrameStartTimes
          .slice(1)
          .map((startMs, index) =>
            window.setTimeout(() => setFrameIndex(index + 1), startMs),
          );
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled, settle]);

  function replay() {
    setFrameIndex(0);
    setSettled(false);
  }

  return (
    <div style={goalBoardStyle}>
      <HowToPlayGoalFrame
        board={
          <div
            role="img"
            aria-label="ゴールの盤面"
            inert
            className="relative isolate overflow-hidden rounded-lg"
            style={{ padding: GOAL_GROUND_PADDING_PX }}
          >
            <div className="absolute inset-0 -z-10">
              <Make24Ground />
            </div>
            <div className={goalBoardWidthClassName}>
              <Make24ClearAnimation
                active={solved && !settled}
                onComplete={settle}
              >
                <Make24Board
                  cards={cards}
                  selection={selection}
                  operation={settled ? null : operation}
                  completed={solved}
                  interactionDisabled
                  onPressCard={ignoreFigurePress}
                  onPressOperator={ignoreFigurePress}
                />
              </Make24ClearAnimation>
            </div>
          </div>
        }
        skippable={!settled}
        skipLabel="24ができた姿まで飛ばす"
        onSkip={settle}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = { GOAL_START_HOLD_MS, goalFrameStartTimes };
