import { useCallback, useEffect, useMemo, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { MinesweeperClearAnimation } from "@/games/minesweeper/ui/board/clear/MinesweeperClearAnimation";
import {
  createMinesweeperExampleBoard,
  listMinesweeperExampleSolveSteps,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import { goalFigure } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/HowToPlayBoard";
import { prefersReducedMotion } from "@/lib/motion";


const GOAL_START_HOLD_MS = 1200;


const GOAL_OPEN_INTERVAL_MS = 110;








export function GoalPlayback() {
  const start = useMemo(() => createMinesweeperExampleBoard(goalFigure), []);
  const steps = useMemo(() => listMinesweeperExampleSolveSteps(start), [start]);
  const [playCount, setPlayCount] = useState(0);
  const [openedCount, setOpenedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);

  // 開いていく間合いはタイマーで刻む。見せ直すたびに刻み直すので、見せ直した回数で張り直す。
  // 最後の姿に落ち着いたら、残りのタイマーを止める。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const total = steps.length;
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setOpenedCount(total);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let count = 1; count <= total; count += 1) {
        timers.push(
          window.setTimeout(
            () => setOpenedCount(count),
            GOAL_START_HOLD_MS + count * GOAL_OPEN_INTERVAL_MS,
          ),
        );
      }
      timers.push(
        window.setTimeout(
          () => setCelebrating(true),
          GOAL_START_HOLD_MS + (total + 2) * GOAL_OPEN_INTERVAL_MS,
        ),
      );
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, steps, settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  function skipToGoal() {
    setOpenedCount(steps.length);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setOpenedCount(0);
    setCelebrating(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  const shown = openedCount === 0 ? start : (steps[openedCount - 1] ?? start);

  return (
    <HowToPlayGoalFrame
      board={
        <MinesweeperClearAnimation
          active={celebrating}
          onComplete={finishCelebration}
        >
          <HowToPlayBoard example={shown} size="goal" label="ゴールの盤面" />
        </MinesweeperClearAnimation>
      }
      skippable={!settled}
      skipLabel="開き終えた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={openedCount === steps.length}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_OPEN_INTERVAL_MS };
