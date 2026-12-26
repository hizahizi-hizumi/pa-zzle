import { playPartStyles } from "@/components/play-part-styles";
import { getNumberSnakeCellPosition } from "@/games/number-snake/puzzle/board";

type NumberSnakeGridProps = {
  size: number;
  /** 選んでいる数字の、前と後ろでいちばん近い数字のマス。 */
  markedCellIndices: readonly number[];
};

/** 蛇の下に敷く、マスの印と区切り。 */
export function NumberSnakeGrid({
  size,
  markedCellIndices,
}: NumberSnakeGridProps) {
  const lines = Array.from(
    { length: size - 1 },
    (_, index) => `M0 ${index + 1}H${size}M${index + 1} 0V${size}`,
  );
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size} ${size}`}
      className="pointer-events-none absolute inset-0 size-full rounded-lg"
    >
      {markedCellIndices.map(function renderMark(cellIndex) {
        const { row, column } = getNumberSnakeCellPosition(size, cellIndex);
        return (
          <rect
            key={cellIndex}
            data-marked-cell={cellIndex}
            x={column}
            y={row}
            width={1}
            height={1}
            className={playPartStyles.selectedFace}
          />
        );
      })}
      <path d={lines.join("")} className={playPartStyles.rule} />
    </svg>
  );
}
