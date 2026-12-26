import { playPartStyles } from "@/components/play-part-styles";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import {
  FUKUMENZAN_BOARD_WIDTH,
  type FukumenzanEquationCell,
} from "@/games/fukumenzan/ui/board/equation-grid";
import { cn } from "@/lib/utils";

type EquationPaperProps = {
  rowCount: number;
  columnCount: number;
  tileHeight: number;
  selectedCells: readonly FukumenzanEquationCell[];
  leadingZeroCells: readonly FukumenzanEquationCell[];
  miscalculatedColumns: readonly number[];
  spotlighting: boolean;
};

const SUM_LINE_WIDTH = 1.6;

/** 選んでいるマスがルールに合わないとき、赤い面の周りに残す、選んだ面の幅。 */
const SELECTED_BAND_WIDTH = 5;

// 隣り合うマスの面の間に、盤の色の筋を見せない。
const FACE_OVERLAP = 0.3;

export function EquationPaper({
  rowCount,
  columnCount,
  tileHeight,
  selectedCells,
  leadingZeroCells,
  miscalculatedColumns,
  spotlighting,
}: EquationPaperProps) {
  const tileWidth = FUKUMENZAN_BOARD_WIDTH / columnCount;
  const boardHeight = tileHeight * rowCount;
  const columnLines = Array.from(
    { length: columnCount - 1 },
    (_, index) => `M${tileWidth * (index + 1)} 0V${boardHeight}`,
  );
  const rowLines = Array.from(
    { length: rowCount - 2 },
    (_, index) => `M0 ${tileHeight * (index + 1)}H${FUKUMENZAN_BOARD_WIDTH}`,
  );

  function isWrongCell({ row, column }: FukumenzanEquationCell): boolean {
    return (
      miscalculatedColumns.includes(column) ||
      leadingZeroCells.some(
        (cell) => cell.row === row && cell.column === column,
      )
    );
  }

  function renderCellFace(
    { row, column }: FukumenzanEquationCell,
    className: string,
  ) {
    return (
      <rect
        key={`${row}:${column}`}
        x={tileWidth * column}
        y={tileHeight * row}
        width={tileWidth + FACE_OVERLAP}
        height={tileHeight + FACE_OVERLAP}
        className={className}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-lg",
        playPartStyles.board,
      )}
    >
      <svg
        className="block size-full"
        viewBox={`0 0 ${FUKUMENZAN_BOARD_WIDTH} ${boardHeight}`}
        preserveAspectRatio="none"
      >
        {miscalculatedColumns.map((column) => (
          <rect
            key={column}
            x={tileWidth * column}
            width={tileWidth + FACE_OVERLAP}
            height={boardHeight}
            className={playPartStyles.wrongFace}
          />
        ))}
        {leadingZeroCells.map((cell) =>
          renderCellFace(cell, playPartStyles.wrongFace),
        )}
        {selectedCells.map((cell) =>
          renderCellFace(cell, playPartStyles.selectedFace),
        )}
        {selectedCells.filter(isWrongCell).map(({ row, column }) => (
          <rect
            key={`${row}:${column}`}
            x={tileWidth * column + SELECTED_BAND_WIDTH}
            y={tileHeight * row + SELECTED_BAND_WIDTH}
            width={tileWidth - 2 * SELECTED_BAND_WIDTH}
            height={tileHeight - 2 * SELECTED_BAND_WIDTH}
            className={playPartStyles.wrongFace}
          />
        ))}
        <path
          d={[...columnLines, ...rowLines].join("")}
          className={playPartStyles.rule}
        />
        <rect
          y={tileHeight * (rowCount - 1) - SUM_LINE_WIDTH / 2}
          width={FUKUMENZAN_BOARD_WIDTH}
          height={SUM_LINE_WIDTH}
          className="fill-play-given"
        />
      </svg>
    </span>
  );
}
