import type { CSSProperties } from "react";
import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import {
  createConnectedLineConnectLine,
  createInitialLineConnectLines,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import { LineConnectFigure } from "@/games/line-connect/ui/board/LineConnectFigure";
import { goalFigure } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { getLineConnectFigureStyle } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-size";
import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";

const { board, routes } = goalFigure;
const scene = getPlaySceneAttributes(lineConnectGroundDesign);

/** 盤のまわりに見せる背景の幅。 */
const GROUND_PADDING_PX = 8;

const goalFrameStyle = {
  ...scene.style,
  padding: GROUND_PADDING_PX,
  "--line-connect-figure-cell": `min(calc((min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GROUND_PADDING_PX * 2}px) / ${board.width}), 56px)`,
} as CSSProperties;

function renderBoard(lines: LineConnectLines, solved: boolean) {
  return (
    <div {...scene} role="img" aria-label="ゴールの盤面" style={goalFrameStyle}>
      <div className="relative" style={getLineConnectFigureStyle(board)}>
        <LineConnectFigure
          board={board}
          lines={lines}
          heldHead={null}
          solved={solved}
        />
      </div>
    </div>
  );
}

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={renderBoard(createInitialLineConnectLines(board), false)}
      goal={renderBoard(routes.map(createConnectedLineConnectLine), true)}
      skipLabel="つなぎ終えた姿まで飛ばす"
    />
  );
}
