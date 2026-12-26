import { useLayoutEffect, useRef } from "react";

import type { TakuzuCell } from "@/games/takuzu/puzzle/board";
import {
  TERMINAL_CELL_HEIGHT,
  TERMINAL_CELL_WIDTH,
  TERMINAL_DIGIT_WIDTH,
  TERMINAL_DIGIT_X,
} from "@/games/takuzu/ui/board/terminal-geometry";
import { terminalGlyphPaths } from "@/games/takuzu/ui/board/terminal-glyph";
import { takuzuTone } from "@/games/takuzu/ui/takuzu-tone";
import { prefersReducedMotion } from "@/lib/motion";

export type TakuzuCellFaceSize = "board" | "figure" | "symbol";

const cellViewBox = `0 0 ${TERMINAL_CELL_WIDTH} ${TERMINAL_CELL_HEIGHT}`;

const viewBoxes = {
  board: cellViewBox,
  figure: cellViewBox,
  // 文に添える正方形の記号では、下線を省き、数字を真ん中に大きく見せる。
  symbol: "1 2 16 16",
} as const satisfies Record<TakuzuCellFaceSize, string>;

const UNDERLINE_Y = 19;
const UNDERLINE_THICKNESS = 8 / 9;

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
  const digitRef = useRef<SVGPathElement>(null);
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
      {given || size === "symbol" ? null : (
        <rect
          x={TERMINAL_DIGIT_X}
          y={UNDERLINE_Y}
          width={TERMINAL_DIGIT_WIDTH}
          height={UNDERLINE_THICKNESS}
          className={takuzuTone.underline}
        />
      )}
      {cell === null ? null : (
        <path
          ref={digitRef}
          data-takuzu-digit=""
          d={terminalGlyphPaths[cell]}
          fill="currentColor"
        />
      )}
    </svg>
  );
}
