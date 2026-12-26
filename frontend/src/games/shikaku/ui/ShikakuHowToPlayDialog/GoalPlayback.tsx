import { useCallback, useEffect, useState } from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import {
  BOARD_RIM_PX,
  getBoardWidthWithin,
} from "@/games/shikaku/ui/board/board-geometry";
import { listShikakuClearSteps } from "@/games/shikaku/ui/board/clear/clear-steps";
import { ShikakuClearAnimation } from "@/games/shikaku/ui/board/clear/ShikakuClearAnimation";
import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import {
  goalBoard,
  goalRectangles,
  goalStates,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { shikakuGroundDesign } from "@/games/shikaku/ui/shikaku-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

const playScene = getPlaySceneAttributes(shikakuGroundDesign);

const GOAL_START_HOLD_MS = 700;
const GOAL_DRAW_INTERVAL_MS = 450;

const goalCount = goalRectangles.length;
const { stepCount } = listShikakuClearSteps(goalRectangles);

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(${getBoardWidthWithin(goalBoard, {
  width: `min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${BOARD_RIM_PX * 2}px`,
  height: `100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)`,
})}, var(--shikaku-goal-cell-max, 100cqw) * ${goalBoard.columns})`;

function ignoreOperation() {}

export function GoalPlayback() {
  const [drawnCount, setDrawnCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);
  // 飛ばしたときと見せ直すときは、部屋ができる動きも消える動きも流さないよう、盤面を作り直す。
  const [boardId, setBoardId] = useState(0);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = prefersReducedMotion()
      ? [
          window.setTimeout(() => {
            setDrawnCount(goalCount);
            setSettled(true);
          }, GOAL_START_HOLD_MS),
        ]
      : [
          ...goalRectangles.map((_, index) =>
            window.setTimeout(
              () => setDrawnCount(index + 1),
              GOAL_START_HOLD_MS + index * GOAL_DRAW_INTERVAL_MS,
            ),
          ),
          window.setTimeout(
            () => setCelebrating(true),
            GOAL_START_HOLD_MS + (goalCount - 1) * GOAL_DRAW_INTERVAL_MS,
          ),
        ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  function showWithoutMotion(count: number, nextSettled: boolean) {
    setDrawnCount(count);
    setCelebrating(false);
    setSettled(nextSettled);
    setBoardId((current) => current + 1);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div
          {...playScene}
          role="img"
          aria-label="ゴールの盤面"
          // 盤面の端が読めるよう、白いページとの間に背景の色を敷く。
          className="bg-play-ground lg:[--shikaku-goal-cell-max:64px]"
          style={{ ...playScene.style, padding: BOARD_RIM_PX }}
        >
          <div
            aria-hidden="true"
            inert
            style={{
              width: goalBoardWidth,
              aspectRatio: `${goalBoard.columns} / ${goalBoard.rows}`,
            }}
          >
            <ShikakuClearAnimation
              active={celebrating}
              stepCount={stepCount}
              onComplete={finishCelebration}
            >
              <ShikakuBoard
                key={boardId}
                board={goalBoard}
                rectangles={goalStates[drawnCount] ?? []}
                interactionDisabled
                completed={celebrating || settled}
                onDrawRectangle={ignoreOperation}
                onRemoveRectangle={ignoreOperation}
              />
            </ShikakuClearAnimation>
          </div>
        </div>
      }
      skippable={!settled}
      skipLabel="切り分け終えた姿まで飛ばす"
      onSkip={() => showWithoutMotion(goalCount, true)}
      replayable={settled}
      onReplay={() => showWithoutMotion(0, false)}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_DRAW_INTERVAL_MS };
