import type { CSSProperties } from "react";
import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { HitofudePuzzleFigure } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import { goalFigure } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";
import {
  getHitofudePuzzleFigureSide,
  hitofudePuzzleGoalCellMaxClassName,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-size";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";

const { board, solution } = goalFigure;

const GOAL_GROUND_PADDING_PX = 12;

const goalSizeStyle = {
  "--hitofude-figure-cell": `min(calc((min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px) / ${board.size}), var(--hitofude-goal-cell-max, 100cqw))`,
} as CSSProperties;

const sceneAttributes = getPlaySceneAttributes(hitofudePuzzleGroundDesign);

function renderBoard(path: readonly number[], solved: boolean) {
  const side = getHitofudePuzzleFigureSide(board.size);
  return (
    <div
      role="img"
      aria-label="ゴールの盤面"
      {...sceneAttributes}
      style={{ ...sceneAttributes.style, padding: GOAL_GROUND_PADDING_PX }}
    >
      <div className="relative" style={{ width: side, height: side }}>
        <HitofudePuzzleFigure
          board={board}
          path={path}
          isDeadEnd={false}
          solved={solved}
        />
      </div>
    </div>
  );
}

export function GoalPlayback() {
  return (
    <div className={hitofudePuzzleGoalCellMaxClassName} style={goalSizeStyle}>
      <HowToPlayGoalCrossFade
        start={renderBoard(solution.slice(0, 1), false)}
        goal={renderBoard(solution, true)}
        skipLabel="通し終えた姿まで飛ばす"
      />
    </div>
  );
}
