import { type CSSProperties, useCallback, useState } from "react";
import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { GoalScene } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/GoalPlayback/GoalScene";
import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";

/** 地の余白（`p-2`）の上下の合計。 */
const GOAL_GROUND_PADDING = "1rem";

const goalBoardStyle = {
  width: `min(24rem, min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${GOAL_GROUND_PADDING})`,
  height: `min(22rem, 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - ${GOAL_GROUND_PADDING} - var(--how-to-play-goal-below, 0px))`,
} as const satisfies CSSProperties;

export function GoalPlayback() {
  const [playId, setPlayId] = useState(0);
  const [settled, setSettled] = useState(false);
  // 始めた再生が、飛ばさずに当てた姿へ着いた後も、描き直さない。
  const [startsAtGoal, setStartsAtGoal] = useState(false);

  function restartScene(atGoal: boolean) {
    setPlayId((current) => current + 1);
    setStartsAtGoal(atGoal);
    setSettled(atGoal);
  }

  const settle = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    restartScene(true);
  }

  function replay() {
    restartScene(false);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div
          role="img"
          aria-label="ゴールの盤面"
          inert
          {...getPlaySceneAttributes(kotobaAteGroundDesign)}
          className="rounded-md bg-play-ground p-2"
        >
          <div className="[container-type:size]" style={goalBoardStyle}>
            <GoalScene
              key={playId}
              startsAtGoal={startsAtGoal}
              onReachGoal={settle}
              onSkipToGoal={skipToGoal}
            />
          </div>
        </div>
      }
      skippable={!settled}
      skipLabel="当てた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}
