import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { TakuzuClearAnimation } from "@/games/takuzu/ui/board/clear/TakuzuClearAnimation";
import {
  createTakuzuExampleBoard,
  type TakuzuExampleBoard,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import type { TakuzuHowToPlayFigureBoard } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/HowToPlayFigure";
import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

type GoalPlaybackProps = {
  goal: TakuzuHowToPlayFigureBoard;
};

/** 始まりの盤面を見せておく間。何が最初からあるかを読み取れる長さにする。 */
const goalGroundAttributes = getPlaySceneAttributes(takuzuGroundDesign);

const GOAL_START_HOLD_MS = 700;

/** 数字を1つずつ入れていく間。本番で入れるときの出方が重なって見える短さにする。 */
const GOAL_PLACE_INTERVAL_MS = 45;

function listPlacedCellIndices(goal: TakuzuExampleBoard): number[] {
  return goal.board.cells.flatMap((cell, cellIndex) =>
    cell !== null && goal.givens.cells[cellIndex] === null ? [cellIndex] : [],
  );
}

function revealPlacedTiles(
  goal: TakuzuExampleBoard,
  placedCellIndices: readonly number[],
  count: number,
): TakuzuExampleBoard {
  const hidden = new Set(placedCellIndices.slice(count));
  return {
    ...goal,
    board: {
      ...goal.board,
      cells: goal.board.cells.map((cell, cellIndex) =>
        hidden.has(cellIndex) ? null : cell,
      ),
    },
  };
}

export function GoalPlayback({ goal }: GoalPlaybackProps) {
  const goalExample = useMemo(() => createTakuzuExampleBoard(goal), [goal]);
  const placedCellIndices = useMemo(
    () => listPlacedCellIndices(goalExample),
    [goalExample],
  );
  const [playCount, setPlayCount] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const total = placedCellIndices.length;
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setRevealedCount(total);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let count = 1; count <= total; count += 1) {
        timers.push(
          window.setTimeout(
            () => setRevealedCount(count),
            GOAL_START_HOLD_MS + count * GOAL_PLACE_INTERVAL_MS,
          ),
        );
      }
      timers.push(
        window.setTimeout(
          () => setCelebrating(true),
          GOAL_START_HOLD_MS + (total + 4) * GOAL_PLACE_INTERVAL_MS,
        ),
      );
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, placedCellIndices, settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);
  const filled = revealedCount === placedCellIndices.length;

  function skipToGoal() {
    setRevealedCount(placedCellIndices.length);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setRevealedCount(0);
    setCelebrating(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  // 広い画面では、置き場所の幅と高さの小さい方に盤面を合わせるので、見せ直すボタンの段の高さを盤面の高さから除く。
  return (
    <div
      style={
        {
          "--takuzu-goal-reserved-block": `${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px`,
        } as CSSProperties
      }
    >
      <HowToPlayGoalFrame
        board={
          <div {...goalGroundAttributes} className="flex bg-play-ground">
            <TakuzuClearAnimation
              active={celebrating}
              cleared={celebrating || settled}
              size={goalExample.columnCount}
              onComplete={finishCelebration}
            >
              <HowToPlayFigure
                example={revealPlacedTiles(
                  goalExample,
                  placedCellIndices,
                  revealedCount,
                )}
                size="goal"
                label="ゴールの盤面"
              />
            </TakuzuClearAnimation>
          </div>
        }
        skippable={!settled}
        skipLabel="埋め終えた姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={filled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS };
