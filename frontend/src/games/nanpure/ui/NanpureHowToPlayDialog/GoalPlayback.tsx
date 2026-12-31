import { type CSSProperties, useMemo } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { NanpureBoard } from "@/games/nanpure/ui/board/NanpureBoard";
import { createNanpureExampleSession } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import { goalBoard } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";

const noIndices: readonly number[] = [];

/** 高さ方向のコンテナがない場合、cqh は小さいビューポートの高さを基準にする。 */
const goalSizeClassName =
  "w-[calc(min(100cqw,var(--how-to-play-goal-board-max,100cqw),calc(100cqh-var(--nanpure-goal-reserved-block)-var(--how-to-play-goal-below,0px)))-1rem)]";

export function GoalPlayback() {
  const { clues, solution } = useMemo(
    () => createNanpureExampleSession(goalBoard).problem,
    [],
  );
  const emptyNotes = useMemo(() => clues.map(() => []), [clues]);

  function renderBoard(cleared: boolean) {
    return (
      <div role="img" aria-label="ゴールの盤面">
        {/* 盤面は本番の部品で描くが押せないので、マスのボタンを読み上げとフォーカスから外し、1枚の絵として名前で伝える。 */}
        <div
          {...getPlaySceneAttributes(nanpureGroundDesign)}
          aria-hidden="true"
          inert
          className="p-2"
        >
          <BoardClearAnimation
            active={false}
            cleared={cleared}
            onComplete={ignoreEvent}
          >
            <NanpureBoard
              board={cleared ? solution : clues}
              clues={clues}
              notes={emptyNotes}
              selectedCellIndex={null}
              conflictCellIndices={noIndices}
              mistakeCellIndices={noIndices}
              sizeClassName={goalSizeClassName}
              onSelectCell={ignoreEvent}
            />
          </BoardClearAnimation>
        </div>
      </div>
    );
  }

  return (
    <div
      style={
        {
          "--nanpure-goal-reserved-block": `${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px`,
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

function ignoreEvent() {}
