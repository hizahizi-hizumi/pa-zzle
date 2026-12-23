import { useCallback, useEffect, useRef, useState } from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { playLineConnectClear } from "@/games/line-connect/ui/board/clear/play-line-clear";
import { LineConnectFigure } from "@/games/line-connect/ui/board/LineConnectFigure";
import {
  goalLines,
  howToPlayBoard,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 700;
const GOAL_LINE_INTERVAL_MS = 450;

type GoalPhase = "drawing" | "celebrating" | "settled";

const goalSide = `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px), 18rem)`;

/** 線を1本ずつ引いて全部のマスを埋め、本番と同じクリア演出で終える。 */
export function GoalPlayback() {
  const figureRef = useRef<SVGSVGElement>(null);
  const [phase, setPhase] = useState<GoalPhase>("drawing");
  const [drawnCount, setDrawnCount] = useState(0);

  useEffect(() => {
    if (phase !== "drawing") {
      return;
    }
    const reducedMotion = prefersReducedMotion();
    const timer = window.setTimeout(
      () => {
        if (reducedMotion) {
          setDrawnCount(goalLines.length);
          setPhase("settled");
        } else if (drawnCount < goalLines.length) {
          setDrawnCount(drawnCount + 1);
        } else {
          setPhase("celebrating");
        }
      },
      drawnCount === 0 ? GOAL_START_HOLD_MS : GOAL_LINE_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, drawnCount]);

  const settle = useCallback(() => {
    setDrawnCount(goalLines.length);
    setPhase("settled");
  }, []);

  useEffect(() => {
    if (phase !== "celebrating") {
      return;
    }
    return playLineConnectClear(figureRef.current, settle);
  }, [phase, settle]);

  function replay() {
    setDrawnCount(0);
    setPhase("drawing");
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div
          role="img"
          aria-label="ゴールの盤面"
          className="relative"
          style={{ width: goalSide, height: goalSide }}
        >
          <LineConnectFigure
            ref={figureRef}
            board={howToPlayBoard}
            lines={goalLines.map((path, line) =>
              line < drawnCount ? path : [[], []],
            )}
            solved={phase !== "drawing"}
          />
        </div>
      }
      skippable={phase !== "settled"}
      skipLabel="つなぎ終えた姿まで飛ばす"
      onSkip={settle}
      replayable={phase === "settled"}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_LINE_INTERVAL_MS };
