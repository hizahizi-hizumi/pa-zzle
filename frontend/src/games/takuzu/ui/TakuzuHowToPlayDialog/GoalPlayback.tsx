import { type CSSProperties, useMemo } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { createTakuzuExampleBoard } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import type { TakuzuHowToPlayFigureBoard } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/HowToPlayFigure";
import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";

type GoalPlaybackProps = {
  goal: TakuzuHowToPlayFigureBoard;
};

const goalGroundAttributes = getPlaySceneAttributes(takuzuGroundDesign);

export function GoalPlayback({ goal }: GoalPlaybackProps) {
  const goalExample = useMemo(() => createTakuzuExampleBoard(goal), [goal]);

  function renderBoard(cleared: boolean) {
    const { givens, board } = goalExample;
    return (
      <div {...goalGroundAttributes} className="flex">
        <BoardClearAnimation
          active={false}
          cleared={cleared}
          onComplete={ignoreCompletion}
        >
          <HowToPlayFigure
            example={{ ...goalExample, board: cleared ? board : givens }}
            size="goal"
            label="ゴールの盤面"
          />
        </BoardClearAnimation>
      </div>
    );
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
      <HowToPlayGoalCrossFade
        start={renderBoard(false)}
        goal={renderBoard(true)}
        skipLabel="埋め終えた姿まで飛ばす"
      />
    </div>
  );
}

function ignoreCompletion() {}
