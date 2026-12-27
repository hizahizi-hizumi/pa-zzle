import { playPartStyles } from "@/components/play-part-styles";
import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { getCellCenter } from "@/games/number-snake/ui/board/board-geometry";

type NumberSnakeDotsProps = {
  size: number;
  numbers: NumberSnakeNumbers;
  /** 選んでいる数字の、前と後ろでいちばん近い数字のマス。 */
  markedCells: ReadonlySet<number>;
};

const DOT_RADIUS = 0.05;

/** 空いているマスの中心の点と、マスの印。 */
export function NumberSnakeDots({
  size,
  numbers,
  markedCells,
}: NumberSnakeDotsProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size} ${size}`}
      className="pointer-events-none absolute inset-0 size-full fill-play-line"
    >
      {numbers.map((number, cellIndex) => {
        const { x, y } = getCellCenter(size, cellIndex);
        if (markedCells.has(cellIndex)) {
          return (
            <rect
              key={`${x}:${y}`}
              data-marked-cell={cellIndex}
              x={x - 0.5}
              y={y - 0.5}
              width={1}
              height={1}
              className={playPartStyles.selectedFace}
            />
          );
        }
        if (number !== null) {
          return null;
        }
        return <circle key={`${x}:${y}`} cx={x} cy={y} r={DOT_RADIUS} />;
      })}
    </svg>
  );
}
