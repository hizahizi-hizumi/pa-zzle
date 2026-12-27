import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { getCellCenter } from "@/games/number-snake/ui/board/board-geometry";

type NumberSnakeDotsProps = {
  size: number;
  numbers: NumberSnakeNumbers;
};

const DOT_RADIUS = 0.05;

/** 空いているマスの中心の点。 */
export function NumberSnakeDots({ size, numbers }: NumberSnakeDotsProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${size} ${size}`}
      className="pointer-events-none absolute inset-0 size-full fill-play-line"
    >
      {numbers.map((number, cellIndex) => {
        if (number !== null) {
          return null;
        }
        const { x, y } = getCellCenter(size, cellIndex);
        return <circle key={`${x}:${y}`} cx={x} cy={y} r={DOT_RADIUS} />;
      })}
    </svg>
  );
}
