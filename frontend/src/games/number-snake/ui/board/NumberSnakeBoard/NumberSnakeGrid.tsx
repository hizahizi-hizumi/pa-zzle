import { playPartStyles } from "@/components/play-part-styles";
import { getNumberSnakeCellPosition } from "@/games/number-snake/puzzle/board";
import { V } from "@/games/number-snake/ui/board/board-geometry";
import { cn } from "@/lib/utils";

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
  const cellPercent = 100 / size;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {(V === "now" || V === "c" ? markedCellIndices : []).map(
        function renderMark(cellIndex) {
          const { row, column } = getNumberSnakeCellPosition(size, cellIndex);
          return (
            <span
              key={cellIndex}
              data-marked-cell={cellIndex}
              className={cn("absolute", playPartStyles.selectedFace)}
              style={{
                left: `${column * cellPercent}%`,
                top: `${row * cellPercent}%`,
                width: `${cellPercent}%`,
                height: `${cellPercent}%`,
              }}
            />
          );
        },
      )}
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 size-full"
      >
        {V !== "now" ? (
          Array.from({ length: size * size }, (_, i) => (
            <circle
              key={`${i}`}
              cx={(i % size) + 0.5}
              cy={Math.floor(i / size) + 0.5}
              r={0.05}
              className="fill-(--play-line-color)"
            />
          ))
        ) : (
          <path d={lines.join("")} className={playPartStyles.rule} />
        )}
      </svg>
    </div>
  );
}
