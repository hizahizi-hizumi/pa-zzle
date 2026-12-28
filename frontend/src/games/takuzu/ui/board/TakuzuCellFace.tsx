import { useLayoutEffect, useRef } from "react";

import { playFigureProportions } from "@/components/play-figure-proportions";
import type { TakuzuCell } from "@/games/takuzu/puzzle/board";
import { prefersReducedMotion } from "@/lib/motion";

export type TakuzuCellFaceSize = "board" | "figure" | "symbol";

const viewBoxes = {
  board: "0 0 18 18",
  figure: "0 0 18 18",
  // 文に添える記号では、空いたマスの点を省き、数字を大きく見せる。
  symbol: "2 2 14 14",
} as const satisfies Record<TakuzuCellFaceSize, string>;

const CELL_CENTER = 9;
const EMPTY_DOT_RADIUS = playFigureProportions.dotRadius * CELL_CENTER * 2;

const DIGIT_HEIGHT = 11.8;
const ZERO_STROKE_WIDTH = 2.2;
const ONE_WIDTH = 4.8;

const TYPED_DIGIT_FLICKER_MS = 180;

const TYPED_DIGIT_FLICKER_EASING = "linear";
const typedDigitFlickerKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: 0.3 },
  { opacity: 0.5, offset: 0.5 },
  { opacity: 1 },
];

type TakuzuCellFaceProps = {
  cell: TakuzuCell;
  given: boolean;
  size: TakuzuCellFaceSize;
  /** 数字が替わったら key を替えて描き直し、点灯の初期状態を決め直す。 */
  settledOnMount?: boolean;
};

export function TakuzuCellFace({
  cell,
  given,
  size,
  settledOnMount = false,
}: TakuzuCellFaceProps) {
  const digitRef = useRef<SVGGElement>(null);
  const flickers =
    cell !== null && !given && size === "board" && !settledOnMount;

  useLayoutEffect(() => {
    if (!flickers || prefersReducedMotion()) {
      return;
    }
    digitRef.current?.animate?.(typedDigitFlickerKeyframes, {
      duration: TYPED_DIGIT_FLICKER_MS,
      easing: TYPED_DIGIT_FLICKER_EASING,
    });
  }, [flickers]);

  return (
    <svg
      aria-hidden="true"
      viewBox={viewBoxes[size]}
      className="block size-full"
    >
      {cell === null && size !== "symbol" ? (
        <circle
          data-takuzu-empty-dot=""
          cx={CELL_CENTER}
          cy={CELL_CENTER}
          r={EMPTY_DOT_RADIUS}
          className="fill-play-dot"
        />
      ) : null}
      {cell === null ? null : (
        <g
          ref={digitRef}
          data-takuzu-digit=""
          className="origin-center [transform-box:fill-box]"
        >
          {cell === "a" ? (
            <circle
              cx={CELL_CENTER}
              cy={CELL_CENTER}
              r={(DIGIT_HEIGHT - ZERO_STROKE_WIDTH) / 2}
              fill="none"
              stroke="currentColor"
              strokeWidth={ZERO_STROKE_WIDTH}
            />
          ) : (
            <rect
              x={CELL_CENTER - ONE_WIDTH / 2}
              y={CELL_CENTER - DIGIT_HEIGHT / 2}
              width={ONE_WIDTH}
              height={DIGIT_HEIGHT}
              fill="currentColor"
            />
          )}
        </g>
      )}
    </svg>
  );
}
