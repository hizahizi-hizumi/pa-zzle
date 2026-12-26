import { useId } from "react";

import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import {
  getCellCenter,
  SHAPE_CELL_SIZE,
  SPOTLIGHT_CORNER_RATIO,
} from "@/games/number-snake/ui/board/board-geometry";
import type { BodySegment } from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";
import {
  NumberSnakeSegment,
  type SegmentKind,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/NumberSnakeSegment";

type NumberSnakeBodyProps = {
  size: number;
  segments: readonly BodySegment[];
  givens: NumberSnakeNumbers;
  separatedNumbers: ReadonlySet<number>;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
  /** チュートリアルの覆いから抜くマス。角を通るほかの数字の節を、抜いた所に見せない。 */
  spotlitCellIndices: readonly number[];
};

/** 数字の下に敷く蛇。小さい数字から重ね、折り返しと斜めの交わりでは、大きい数字の節が上を通る。 */
export function NumberSnakeBody({
  size,
  segments,
  givens,
  separatedNumbers,
  completed,
  spotlitCellIndices,
}: NumberSnakeBodyProps) {
  const idPrefix = `number-snake-spotlight-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const shapeSize = size * SHAPE_CELL_SIZE;

  function getKind(number: number): SegmentKind {
    const kind = givens.includes(number) ? "given" : "own";
    return separatedNumbers.has(number) ? `separated-${kind}` : kind;
  }

  function renderSegment(segment: BodySegment) {
    const { number, body } = segment;
    const previous = segments.find((other) => other.number === number - 1);
    const kind = getKind(number);
    return (
      <NumberSnakeSegment
        key={number}
        size={size}
        segment={segment}
        kind={kind}
        // 同じ色の2節が鋭く折り返すとき、重なりの中に縁を残さない。
        coveringSegment={
          body?.beforeHalf &&
          previous?.body?.beforeHalf &&
          getKind(previous.number) === kind
            ? previous
            : null
        }
        completed={completed}
      />
    );
  }

  function renderSpotlight(cellIndex: number, fill?: string) {
    const { x, y } = getCellCenter(size, cellIndex);
    return (
      <rect
        key={cellIndex}
        x={(x - 0.5) * SHAPE_CELL_SIZE}
        y={(y - 0.5) * SHAPE_CELL_SIZE}
        width={SHAPE_CELL_SIZE}
        height={SHAPE_CELL_SIZE}
        rx={SHAPE_CELL_SIZE * SPOTLIGHT_CORNER_RATIO}
        fill={fill}
      />
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${shapeSize} ${shapeSize}`}
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      fill="none"
    >
      {spotlitCellIndices.length > 0 && (
        <defs>
          <mask
            id={`${idPrefix}-unlit`}
            maskUnits="userSpaceOnUse"
            x={0}
            y={0}
            width={shapeSize}
            height={shapeSize}
          >
            <rect width={shapeSize} height={shapeSize} fill="white" />
            {spotlitCellIndices.map((cellIndex) =>
              renderSpotlight(cellIndex, "black"),
            )}
          </mask>
          {spotlitCellIndices.map((cellIndex) => (
            <clipPath key={cellIndex} id={`${idPrefix}-${cellIndex}`}>
              {renderSpotlight(cellIndex)}
            </clipPath>
          ))}
        </defs>
      )}
      <g
        mask={
          spotlitCellIndices.length > 0 ? `url(#${idPrefix}-unlit)` : undefined
        }
      >
        {segments.map(renderSegment)}
      </g>
      {spotlitCellIndices.map(function renderSpotlitSegment(cellIndex) {
        const segment = segments.find((other) => other.cellIndex === cellIndex);
        return (
          segment && (
            <g key={cellIndex} clipPath={`url(#${idPrefix}-${cellIndex})`}>
              {renderSegment(segment)}
            </g>
          )
        );
      })}
    </svg>
  );
}
