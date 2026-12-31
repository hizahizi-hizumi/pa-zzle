import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { MagicSquareBoard as MagicSquareBoardCells } from "@/games/magic-square/puzzle/board";
import { listMagicSquareLineEvaluations } from "@/games/magic-square/puzzle/rules";
import { getMagicSquareFrameUnits } from "@/games/magic-square/ui/board/board-layout";
import { MagicSquareBoard } from "@/games/magic-square/ui/board/MagicSquareBoard";
import { goalBoard } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/figure-boards";
import { magicSquareGroundDesign } from "@/games/magic-square/ui/magic-square-ground-design";

function ignore(): void {}

const units = getMagicSquareFrameUnits(goalBoard.answer.size);
/** 盤面のまわりに見せる地の、左右と上下それぞれの余白の合計。 */
const GROUND_PADDING = "1rem";
const goalWidth = `min(100cqw - ${GROUND_PADDING}, var(--how-to-play-goal-board-max, 100cqw) - ${GROUND_PADDING}, (100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px) - ${GROUND_PADDING}) * ${units.columns / units.rows})`;

function renderBoard(board: MagicSquareBoardCells, cleared: boolean) {
  return (
    <div
      {...getPlaySceneAttributes(magicSquareGroundDesign)}
      role="img"
      aria-label="ゴールの盤面"
      className="p-2"
    >
      <div
        aria-hidden="true"
        inert
        style={{
          width: goalWidth,
          aspectRatio: `${units.columns} / ${units.rows}`,
        }}
      >
        <BoardClearAnimation
          active={false}
          cleared={cleared}
          onComplete={ignore}
        >
          <MagicSquareBoard
            givens={goalBoard.givens}
            board={board}
            lineEvaluations={listMagicSquareLineEvaluations(board)}
            selectedCellIndex={null}
            interactionDisabled
            onSelectCell={ignore}
          />
        </BoardClearAnimation>
      </div>
    </div>
  );
}

export function GoalPlayback() {
  return (
    <HowToPlayGoalCrossFade
      start={renderBoard(goalBoard.givens, false)}
      goal={renderBoard(goalBoard.answer, true)}
      skipLabel="埋め終えた姿まで飛ばす"
    />
  );
}
