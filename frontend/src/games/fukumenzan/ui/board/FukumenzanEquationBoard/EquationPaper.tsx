import { PlaySelectedRect } from "@/components/PlaySelectedRect";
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
  spotlighting: boolean;
};

const SUM_LINE_WIDTH = 1.6;

/** 選んでいるマスがルールに合わないとき、赤い面の内側に引く、選んだ面の色の線の太さ。 */
const SELECTED_WRONG_LINE_WIDTH = 3;

// 隣り合うマスの面の間に、背景の色の筋を見せない。
const FACE_OVERLAP = 0.3;

export function EquationPaper({
  rowCount,
  columnCount,
  tileHeight,
  selectedCells,
  leadingZeroCells,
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

  return (
    <span
      aria-hidden="true"
      {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden",
        playPartStyles.boardEdge,
      )}
    >
      <svg
        className="block size-full"
        viewBox={`0 0 ${FUKUMENZAN_BOARD_WIDTH} ${boardHeight}`}
        preserveAspectRatio="none"
      >
        {selectedCells.map(({ row, column }) => (
          <PlaySelectedRect
            key={`${row}:${column}`}
            x={tileWidth * column}
            y={tileHeight * row}
            width={tileWidth + FACE_OVERLAP}
            height={tileHeight + FACE_OVERLAP}
            unitsPerPixel={1}
          />
        ))}
        {leadingZeroCells.map(({ row, column }) => (
          <rect
            key={`${row}:${column}`}
            x={tileWidth * column}
            y={tileHeight * row}
            width={tileWidth + FACE_OVERLAP}
            height={tileHeight + FACE_OVERLAP}
            className={playPartStyles.wrongFace}
          />
        ))}
        {leadingZeroCells
          .filter((zero) =>
            selectedCells.some(
              ({ row, column }) => row === zero.row && column === zero.column,
            ),
          )
          .map(({ row, column }) => (
            <rect
              key={`${row}:${column}`}
              x={tileWidth * column + SELECTED_WRONG_LINE_WIDTH / 2}
              y={tileHeight * row + SELECTED_WRONG_LINE_WIDTH / 2}
              width={tileWidth - SELECTED_WRONG_LINE_WIDTH}
              height={tileHeight - SELECTED_WRONG_LINE_WIDTH}
              strokeWidth={SELECTED_WRONG_LINE_WIDTH}
              className="fill-none stroke-play-selected"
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
