import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { NurikabeOperation } from "@/games/nurikabe/play/stroke-operation";
import { createNurikabeCellViews } from "@/games/nurikabe/session/session";
import { NurikabeClearAnimation } from "@/games/nurikabe/ui/board/clear/NurikabeClearAnimation";
import { getNurikabeGoalCellStyle } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-size";
import {
  createGoalFrame,
  goalClueGrid,
  goalPaintOrder,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/goal-frames";
import { HowToPlayFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

/** 始まりの盤面を見せておく間。最初にあるのが数字だけだと読み取れる長さにする。 */
const GOAL_START_HOLD_MS = 700;

const GOAL_PAINT_INTERVAL_MS = 80;

const goalSizeStyle = getNurikabeGoalCellStyle(goalClueGrid.width);

const total = goalPaintOrder.length;

const lastPaint: NurikabeOperation = {
  id: 1,
  type: "painted",
  cell: "sea",
  lastCellIndex: goalPaintOrder[total - 1] ?? 0,
  cellCount: 1,
};

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [paintedCount, setPaintedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setPaintedCount(total);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let count = 1; count <= total; count += 1) {
        timers.push(
          window.setTimeout(
            () => {
              setPaintedCount(count);
              setCelebrating(count === total);
            },
            GOAL_START_HOLD_MS + count * GOAL_PAINT_INTERVAL_MS,
          ),
        );
      }
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  function skipToGoal() {
    setPaintedCount(total);
    finishCelebration();
  }

  function replay() {
    setPaintedCount(0);
    setCelebrating(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  const board = createGoalFrame(paintedCount);
  return (
    <div style={goalSizeStyle}>
      <HowToPlayGoalFrame
        board={
          <div
            role="img"
            aria-label="ゴールの盤面"
            className="rounded-md bg-play-ground p-2"
          >
            <NurikabeClearAnimation
              active={celebrating}
              onComplete={finishCelebration}
            >
              <HowToPlayFigure
                width={board.width}
                height={board.height}
                cells={createNurikabeCellViews(goalClueGrid, board)}
                size="goal"
                operation={paintedCount === total ? lastPaint : null}
                solved={paintedCount === total}
              />
            </NurikabeClearAnimation>
          </div>
        }
        skippable={!settled}
        skipLabel="塗り終えた姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PAINT_INTERVAL_MS };
