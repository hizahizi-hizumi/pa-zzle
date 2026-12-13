import { useCallback, useEffect, useMemo, useState } from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import type { MagicSquareBoard as MagicSquareBoardCells } from "@/games/magic-square/puzzle/board";
import { listMagicSquareLineEvaluations } from "@/games/magic-square/puzzle/rules";
import { getMagicSquareFrameUnits } from "@/games/magic-square/ui/board/board-layout";
import { MagicSquareBoard } from "@/games/magic-square/ui/board/MagicSquareBoard";
import {
  goalBoard,
  listMagicSquareReadingOrder,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/figure-boards";
import { prefersReducedMotion } from "@/lib/motion";


const GOAL_START_HOLD_MS = 700;


const GOAL_PLACE_INTERVAL_MS = 260;


const GOAL_CLEAR_DELAY_MS = 300;

function ignore(): void {}





const units = getMagicSquareFrameUnits(goalBoard.answer.size);
const goalWidth = `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), (100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) * ${units.columns / units.rows})`;








export function GoalPlayback() {
  const order = useMemo(
    () => listMagicSquareReadingOrder(goalBoard.givens),
    [],
  );
  const [playCount, setPlayCount] = useState(0);
  const [placedCount, setPlacedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);

  // 置いていく間合いはタイマーで刻む。見せ直すたびに刻み直すので、見せ直した回数で張り直す。
  // 最後の姿に落ち着いたら、残りのタイマーを止める。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const total = order.length;
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setPlacedCount(total);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let count = 1; count <= total; count += 1) {
        timers.push(
          window.setTimeout(
            () => setPlacedCount(count),
            GOAL_START_HOLD_MS + (count - 1) * GOAL_PLACE_INTERVAL_MS,
          ),
        );
      }
      timers.push(
        window.setTimeout(
          () => setCelebrating(true),
          GOAL_START_HOLD_MS +
            (total - 1) * GOAL_PLACE_INTERVAL_MS +
            GOAL_CLEAR_DELAY_MS,
        ),
      );
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, order, settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  const placed = new Set(order.slice(0, placedCount));
  const board: MagicSquareBoardCells = {
    size: goalBoard.answer.size,
    cells: goalBoard.answer.cells.map((cell, cellIndex) =>
      goalBoard.givens.cells[cellIndex] !== null || placed.has(cellIndex)
        ? cell
        : null,
    ),
  };

  function skipToGoal() {
    setPlacedCount(order.length);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setPlacedCount(0);
    setCelebrating(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面">
          { }
          <div
            aria-hidden="true"
            inert
            style={{
              width: goalWidth,
              aspectRatio: `${units.columns} / ${units.rows}`,
            }}
          >
            <MagicSquareBoard
              givens={goalBoard.givens}
              board={board}
              lineEvaluations={listMagicSquareLineEvaluations(board)}
              selectedCellIndex={null}
              interactionDisabled
              clearing={celebrating}
              onSelectCell={ignore}
              onClearAnimationComplete={finishCelebration}
            />
          </div>
        </div>
      }
      skippable={!settled}
      skipLabel="埋め終えた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={placedCount === order.length}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_PLACE_INTERVAL_MS,
  GOAL_CLEAR_DELAY_MS,
};
