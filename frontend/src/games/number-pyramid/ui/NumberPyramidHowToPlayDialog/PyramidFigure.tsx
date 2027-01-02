import {
  type NumberPyramidBoard as NumberPyramidBoardState,
  parseNumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";
import { findNumberPyramidViolations } from "@/games/number-pyramid/puzzle/rules";
import { NumberPyramidBoard } from "@/games/number-pyramid/ui/board/NumberPyramidBoard";

type PyramidFigureProps = {
  /** 上の段から順に書く。空きは `.` で書く。 */
  rows: readonly string[];
  /** 最初からある数だけを、`rows` と同じ形で書く。渡さなければ、どれも最初からある数として描く。 */
  clueRows?: readonly string[];
  label: string;
  cellSize: string;
};

function ignoreSelect() {}

export function PyramidFigure({
  rows,
  clueRows = rows,
  label,
  cellSize,
}: PyramidFigureProps) {
  const board: NumberPyramidBoardState = parseNumberPyramidBoard(rows);
  return (
    <div
      role="img"
      aria-label={label}
      className="max-w-full"
      style={{ width: `calc(${board.baseSize} * ${cellSize})` }}
    >
      <div aria-hidden="true">
        <NumberPyramidBoard
          clues={parseNumberPyramidBoard(clueRows)}
          board={board}
          memos={[]}
          selectedCellIndex={null}
          violations={findNumberPyramidViolations(board, null)}
          interactionDisabled
          onSelectCell={ignoreSelect}
        />
      </div>
    </div>
  );
}
