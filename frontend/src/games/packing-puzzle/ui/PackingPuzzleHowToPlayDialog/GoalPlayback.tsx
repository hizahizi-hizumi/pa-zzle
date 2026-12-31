import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import {
  createInitialPackingPuzzleState,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { goalFigure } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import {
  getPackingPuzzleFigureBoxAttributes,
  getPackingPuzzleGoalCellStyle,
  packingPuzzleGoalGroundAttributes,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-size";

const { board, solution } = goalFigure;

const goalBoxAttributes = getPackingPuzzleFigureBoxAttributes(board);
const goalCellStyle = getPackingPuzzleGoalCellStyle(
  board,
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
);

function ignoreBoardOperation() {}

function renderBoard(puzzleState: PackingPuzzleState) {
  return (
    <div {...packingPuzzleGoalGroundAttributes}>
      <div
        role="img"
        aria-label="ゴールの盤面"
        inert
        className="isolate"
        {...goalBoxAttributes}
      >
        <PackingPuzzleBoard
          board={board}
          puzzleState={puzzleState}
          operation={null}
          interactionDisabled
          embedded
          onTapPiece={ignoreBoardOperation}
          onDropPiece={ignoreBoardOperation}
        />
      </div>
    </div>
  );
}

export function GoalPlayback() {
  return (
    <div style={goalCellStyle}>
      <HowToPlayGoalCrossFade
        start={renderBoard(createInitialPackingPuzzleState(board))}
        // どのピースで埋めたかが分かるよう、境目の残る、完成する前の姿で見せる。
        goal={renderBoard(solution)}
        skipLabel="詰め終わった姿まで飛ばす"
      />
    </div>
  );
}
