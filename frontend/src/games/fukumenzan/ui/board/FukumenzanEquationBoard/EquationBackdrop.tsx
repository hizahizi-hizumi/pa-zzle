import { PlaySelectedRect } from "@/components/PlaySelectedRect";
import { playPartStyles } from "@/components/play-part-styles";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import {
  FUKUMENZAN_BOARD_WIDTH,
  type FukumenzanEquationCell,
} from "@/games/fukumenzan/ui/board/equation-grid";

type EquationBackdropProps = {
  rowCount: number;
  columnCount: number;
  tileHeight: number;
  selectedCells: readonly FukumenzanEquationCell[];
  leadingZeroCells: readonly FukumenzanEquationCell[];
  spotlighting: boolean;
};

const SUM_LINE_WIDTH = 1.6;

/** 選んでいるマスがルールに合わないとき、赤い面を囲む、選んだ面の色の線の太さ。 */
const SELECTED_WRONG_LINE_WIDTH = 3;

// 隣り合うマスの面の間に、背景の色の筋を見せない。
const FACE_OVERLAP = 0.3;

export function EquationBackdrop({
  rowCount,
  columnCount,
  tileHeight,
  selectedCells,
  leadingZeroCells,
  spotlighting,
}: EquationBackdropProps) {
  const tileWidth = FUKUMENZAN_BOARD_WIDTH / columnCount;
  const boardHeight = tileHeight * rowCount;

  return (
    <span
      aria-hidden="true"
      {...(spotlighting && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      className="pointer-events-none absolute inset-0 overflow-hidden"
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
        {leadingZeroCells.map(({ row, column }) => {
          // 選んだマスでは、下に敷いた選んだ面の縁を残し、その内側だけを赤くする。
          const inset = selectedCells.some(
            (selected) => selected.row === row && selected.column === column,
          )
            ? SELECTED_WRONG_LINE_WIDTH
            : 0;
          return (
            <rect
              key={`${row}:${column}`}
              x={tileWidth * column + inset}
              y={tileHeight * row + inset}
              width={tileWidth - 2 * inset}
              height={tileHeight - 2 * inset}
              className={playPartStyles.wrongFace}
            />
          );
        })}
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
