import { useCallback, useEffect, useMemo, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import {
  createGoalFigure,
  goalLineCount,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { GOAL_PANEL_PADDING_PX } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 600;
const GOAL_LINE_INTERVAL_MS = 160;

type GoalPhase = "drawing" | "celebrating" | "settled";

export function GoalPlayback() {
  const [phase, setPhase] = useState<GoalPhase>("drawing");
  const [drawnCount, setDrawnCount] = useState(0);
  const [skipCount, setSkipCount] = useState(0);

  useEffect(() => {
    if (phase !== "drawing") {
      return;
    }
    const lineIntervalMs = prefersReducedMotion() ? 0 : GOAL_LINE_INTERVAL_MS;
    let shownCount = 0;
    let timer = window.setTimeout(drawNext, GOAL_START_HOLD_MS);

    function drawNext() {
      shownCount = lineIntervalMs === 0 ? goalLineCount : shownCount + 1;
      setDrawnCount(shownCount);
      if (shownCount === goalLineCount) {
        setPhase("celebrating");
        return;
      }
      timer = window.setTimeout(drawNext, lineIntervalMs);
    }

    return () => window.clearTimeout(timer);
  }, [phase]);

  // クリア演出の途中で描き直しても演出を流し直さないよう、立てた数が変わるときだけ作る。
  const figure = useMemo(() => createGoalFigure(drawnCount), [drawnCount]);

  const finishCelebration = useCallback(() => setPhase("settled"), []);

  function skipToGoal() {
    setDrawnCount(goalLineCount);
    setPhase("settled");
    setSkipCount((count) => count + 1);
  }

  function replay() {
    setDrawnCount(0);
    setPhase("drawing");
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div
          className="rounded-lg bg-play-ground"
          style={{ padding: GOAL_PANEL_PADDING_PX }}
        >
          <HowToPlayFigure
            // 飛ばしたら盤面を開き直し、残りの柵が一斉に立つ動きを見せない。
            key={skipCount}
            figure={figure}
            size="goal"
            label="ゴールの盤面"
            solved={phase !== "drawing"}
            clearing={phase === "celebrating"}
            onClearAnimationComplete={finishCelebration}
          />
        </div>
      }
      skippable={phase !== "settled"}
      skipLabel="輪ができた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={phase === "settled"}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_LINE_INTERVAL_MS };
