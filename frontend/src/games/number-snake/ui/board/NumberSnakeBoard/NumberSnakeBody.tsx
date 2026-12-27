import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import {
  SHAPE_CELL_SIZE,
  V,
} from "@/games/number-snake/ui/board/board-geometry";
import type { BodySegment } from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";
import {
  NumberSnakeSegment,
  type SegmentKind,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/NumberSnakeSegment";
import { ThinSnake } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/ThinSnake";

type NumberSnakeBodyProps = {
  size: number;
  segments: readonly BodySegment[];
  givens: NumberSnakeNumbers;
  separatedNumbers: ReadonlySet<number>;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
  markedCellIndices?: readonly number[];
};

/** 数字の下に敷く蛇。小さい数字から重ね、折り返しと斜めの交わりでは、大きい数字の節が上を通る。 */
export function NumberSnakeBody({
  size,
  segments,
  givens,
  separatedNumbers,
  completed,
  markedCellIndices = [],
}: NumberSnakeBodyProps) {
  const shapeSize = size * SHAPE_CELL_SIZE;

  function getKind(number: number): SegmentKind {
    const kind = givens.includes(number) ? "given" : "own";
    return separatedNumbers.has(number) ? `separated-${kind}` : kind;
  }

  function findCoveringSegment({ number, body }: BodySegment) {
    const previous = segments.find((other) => other.number === number - 1);
    if (!body?.beforeHalf || !previous?.body?.beforeHalf) {
      return null;
    }
    const kind = getKind(previous.number);
    // 同じ色の2節が鋭く折り返すとき、重なりの中に縁を残さない。
    return completed || kind === getKind(number) ? { ...previous, kind } : null;
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${shapeSize} ${shapeSize}`}
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      fill="none"
    >
      {V !== "now" && !completed && (
        <ThinSnake
          size={size}
          segments={segments}
          getKind={getKind}
          marked={markedCellIndices}
        />
      )}
      {(V === "now" || completed) &&
        segments.map((segment) => (
          <NumberSnakeSegment
            key={segment.number}
            size={size}
            segment={segment}
            kind={getKind(segment.number)}
            coveringSegment={findCoveringSegment(segment)}
            completed={completed}
          />
        ))}
    </svg>
  );
}
