import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import { FRAME_RIM_CELLS } from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleBoard } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard";
import { figureBoard } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";

type BoardFigureProps = {
  label: string;
  puzzleState: PackingPuzzleState;
  size: "goal" | "example";
};

const cellPxBySize = { goal: 56, example: 28 } as const;

function ignoreFigureOperation(): void {}

export function BoardFigure({ label, puzzleState, size }: BoardFigureProps) {
  const { rowCount, columnCount } = figureBoard.frame;
  const cellPx = cellPxBySize[size];
  return (
    <div
      role="img"
      aria-label={label}
      inert
      style={{
        width: (columnCount + FRAME_RIM_CELLS * 2) * cellPx,
        height: (rowCount + FRAME_RIM_CELLS * 2) * cellPx,
      }}
    >
      <PackingPuzzleBoard
        board={figureBoard}
        puzzleState={puzzleState}
        interactionDisabled
        showsTray={false}
        onTapPiece={ignoreFigureOperation}
        onDropPiece={ignoreFigureOperation}
      />
    </div>
  );
}
