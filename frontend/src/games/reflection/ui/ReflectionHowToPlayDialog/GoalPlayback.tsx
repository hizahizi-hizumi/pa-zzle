import type { CSSProperties } from "react";

import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { ReflectionBoard as ReflectionBoardState } from "@/games/reflection/puzzle/board";
import { computeReflectionClues } from "@/games/reflection/puzzle/laser";
import { listReflectionClueMatches } from "@/games/reflection/puzzle/rules";
import { getReflectionFigureExtent } from "@/games/reflection/ui/board/board-geometry";
import { ReflectionBoard } from "@/games/reflection/ui/board/ReflectionBoard";
import { goalFigure } from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-boards";
import {
  getReflectionFigureSide,
  reflectionGoalUnitMaxClassName,
} from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-size";
import { reflectionGroundDesign } from "@/games/reflection/ui/reflection-ground-design";

const { solution } = goalFigure;
const clues = computeReflectionClues(solution);
const emptyBoard: ReflectionBoardState = {
  size: solution.size,
  cells: solution.cells.map(() => null),
};

const goalSizeStyle = {
  "--reflection-figure-unit": `min(calc(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) / ${getReflectionFigureExtent(solution.size)}), var(--reflection-goal-unit-max))`,
} as CSSProperties;

const playScene = getPlaySceneAttributes(reflectionGroundDesign);

function ignoreBoardPress() {}

function renderBoard(board: ReflectionBoardState, completed: boolean) {
  const side = getReflectionFigureSide(solution.size);
  return (
    <div
      {...playScene}
      role="img"
      aria-label="ゴールの盤面"
      className="relative"
      style={{ ...playScene.style, width: side, height: side }}
    >
      <ReflectionBoard
        board={board}
        clues={clues}
        clueMatches={listReflectionClueMatches(board, clues)}
        selection={null}
        laser={null}
        interactionDisabled
        completed={completed}
        allPiecesPlaced={completed}
        onSelectCell={ignoreBoardPress}
        onSelectClue={ignoreBoardPress}
        onRemovePiece={ignoreBoardPress}
      />
    </div>
  );
}

export function GoalPlayback() {
  return (
    <div className={reflectionGoalUnitMaxClassName} style={goalSizeStyle}>
      <HowToPlayGoalCrossFade
        start={renderBoard(emptyBoard, false)}
        goal={renderBoard(solution, true)}
        skipLabel="置き終えた姿まで飛ばす"
      />
    </div>
  );
}
