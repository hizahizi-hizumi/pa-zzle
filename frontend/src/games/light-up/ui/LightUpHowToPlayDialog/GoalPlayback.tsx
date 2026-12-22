import { useCallback, useEffect, useMemo, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import { createLightUpCellViews } from "@/games/light-up/session/session";
import { listLightUpClearSteps } from "@/games/light-up/ui/board/clear/clear-steps";
import { LightUpClearAnimation } from "@/games/light-up/ui/board/clear/LightUpClearAnimation";
import {
  createGoalFigure,
  goalBulbCells,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 600;

const goalBulbCount = goalBulbCells.length;
const goalFigure = createGoalFigure(goalBulbCount);
const goalClearStepCount = listLightUpClearSteps(
  goalFigure.board.size,
  createLightUpCellViews(goalFigure.board, goalFigure.placements),
).stepCount;

/** `count` 個目の電球を置いた操作。本番の盤面と同じく、置いた電球の光を伸ばす。音は鳴らさない。 */
function createPlacedOperation(count: number): LightUpOperation | null {
  const cellIndex = goalBulbCells[count - 1];
  return cellIndex === undefined
    ? null
    : { id: count, type: "bulb-lit", cellIndex };
}
const GOAL_PLACE_INTERVAL_MS = 380;

/**
 * 入口のゴールの盤面。暗い展示室に電球を1つずつ置き、本番と同じく置いた電球から光が伸びて床が照らされていく様子を見せ、
 * 全部照らしたら本番の完成演出でともす。
 * 動きを減らす設定では、始まりの盤面を短く見せてから、照らし終えた姿を動かさずに見せる。見せ直したときも同じにする。
 */
export function GoalPlayback() {
  const [settled, setSettled] = useState(false);
  const [placedCount, setPlacedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = prefersReducedMotion()
      ? [
          window.setTimeout(() => {
            setPlacedCount(goalBulbCount);
            setSettled(true);
          }, GOAL_START_HOLD_MS),
        ]
      : [
          ...Array.from({ length: goalBulbCount }, (_, index) =>
            window.setTimeout(
              () => setPlacedCount(index + 1),
              GOAL_START_HOLD_MS + index * GOAL_PLACE_INTERVAL_MS,
            ),
          ),
          window.setTimeout(
            () => setCelebrating(true),
            GOAL_START_HOLD_MS + goalBulbCount * GOAL_PLACE_INTERVAL_MS,
          ),
        ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled]);

  // 完成演出を始めるなどで描き直しても最後の電球の動きを流し直さないよう、置いた数が変わるときだけ作る。
  const figure = useMemo(() => createGoalFigure(placedCount), [placedCount]);
  const operation = useMemo(
    () => (settled ? null : createPlacedOperation(placedCount)),
    [settled, placedCount],
  );

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  function skipToGoal() {
    setPlacedCount(goalBulbCount);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setPlacedCount(0);
    setCelebrating(false);
    setSettled(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div className="p-2">
          <LightUpClearAnimation
            active={celebrating}
            stepCount={goalClearStepCount}
            onComplete={finishCelebration}
          >
            <HowToPlayFigure
              figure={figure}
              size="goal"
              label="ゴールの盤面"
              operation={operation}
              completed={celebrating || settled}
            />
          </LightUpClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="照らし終えた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={placedCount === goalBulbCount && settled}
      onReplay={replay}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS };
