import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import {
  fillNumberPyramidSums,
  findNumberPyramidViolations,
} from "@/games/number-pyramid/puzzle/rules";
import { NumberPyramidBoard } from "@/games/number-pyramid/ui/board/NumberPyramidBoard";

type PyramidFigureProps = {
  /** 最初からある数と、遊ぶ人が入れた数を、上の段から順に書く。空きは `.` で書く。足し算で埋まる数は、本番と同じに埋める。 */
  rows: readonly string[];
  /** 最初からある数だけを、`rows` と同じ形で書く。 */
  clueRows: readonly string[];
  label: string;
  cellSize: string;
};

function ignoreSelect() {}

export function PyramidFigure({
  rows,
  clueRows,
  label,
  cellSize,
}: PyramidFigureProps) {
  const entered = parseNumberPyramidBoard(rows);
  const board = fillNumberPyramidSums(entered);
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
          sumCellIndices={board.cells.flatMap((value, cellIndex) =>
            value !== null && entered.cells[cellIndex] === null
              ? [cellIndex]
              : [],
          )}
          selectedCellIndex={null}
          violations={findNumberPyramidViolations(board, null)}
          interactionDisabled
          onSelectCell={ignoreSelect}
        />
      </div>
    </div>
  );
}
