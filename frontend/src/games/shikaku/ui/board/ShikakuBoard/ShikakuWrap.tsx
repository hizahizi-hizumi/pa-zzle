import type { Ref } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import {
  CELL_UNIT,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import { CUT_WIDTH } from "@/games/shikaku/ui/board/ShikakuBoard/cut";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { wrapColors } from "@/games/shikaku/ui/chocolate-colors";
import { cn } from "@/lib/utils";

type ShikakuWrapProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle & { wrapIndex: number };
  faded?: boolean;
  ref?: Ref<HTMLSpanElement>;
};

const BEVEL_WIDTH = 9;
const FOLD_DEPTH = 18;
const SHEEN_WIDTH = 20;
const SHEEN_SLOPE = 0.5;

/** 包み紙で包んだ姿。ふちの面、斜めの光の帯、短い辺で折り込んだ三角を、平らな面で重ねる。 */
export function ShikakuWrap({
  board,
  rectangle,
  faded = false,
  ref,
}: ShikakuWrapProps) {
  const colors = wrapColors[rectangle.wrapIndex % wrapColors.length];
  if (colors === undefined) {
    return null;
  }
  const outer = {
    left: rectangle.left * CELL_UNIT + CUT_WIDTH,
    top: rectangle.top * CELL_UNIT + CUT_WIDTH,
    right: (rectangle.left + rectangle.width) * CELL_UNIT - CUT_WIDTH,
    bottom: (rectangle.top + rectangle.height) * CELL_UNIT - CUT_WIDTH,
  };
  const face = {
    left: outer.left + BEVEL_WIDTH,
    top: outer.top + BEVEL_WIDTH,
    right: outer.right - BEVEL_WIDTH,
    bottom: outer.bottom - BEVEL_WIDTH,
  };
  const middleX = (face.left + face.right) / 2;
  const middleY = (face.top + face.bottom) / 2;
  const folds =
    rectangle.width >= rectangle.height
      ? [
          `M${face.left} ${face.top}L${face.left + FOLD_DEPTH} ${middleY}L${face.left} ${face.bottom}Z`,
          `M${face.right} ${face.top}L${face.right - FOLD_DEPTH} ${middleY}L${face.right} ${face.bottom}Z`,
        ]
      : [
          `M${face.left} ${face.top}L${middleX} ${face.top + FOLD_DEPTH}L${face.right} ${face.top}Z`,
          `M${face.left} ${face.bottom}L${middleX} ${face.bottom - FOLD_DEPTH}L${face.right} ${face.bottom}Z`,
        ];
  const sheenShift = (face.bottom - face.top) * SHEEN_SLOPE;
  const sheenStarts = [
    middleX + sheenShift / 2 - SHEEN_WIDTH * 1.4,
    middleX + sheenShift / 2 + SHEEN_WIDTH * 0.2,
  ];

  return (
    <span
      ref={ref}
      className={cn("absolute inset-0 block", faded && "opacity-30")}
    >
      <svg
        aria-hidden="true"
        className="block size-full"
        viewBox={getRectangleViewBox(rectangle)}
        preserveAspectRatio="none"
      >
        <rect
          x={rectangle.left * CELL_UNIT}
          y={rectangle.top * CELL_UNIT}
          width={rectangle.width * CELL_UNIT}
          height={rectangle.height * CELL_UNIT}
          className="fill-(--chocolate-tray)"
        />
        <path
          fill={colors.face}
          d={`M${face.left} ${face.top}H${face.right}V${face.bottom}H${face.left}Z`}
        />
        {/* 入れ子の svg の枠で切り、細い四角でも光の帯を面の外へ出さない。 */}
        <svg
          aria-hidden="true"
          x={face.left}
          y={face.top}
          width={face.right - face.left}
          height={face.bottom - face.top}
          viewBox={`${face.left} ${face.top} ${face.right - face.left} ${face.bottom - face.top}`}
        >
          <path
            fill={colors.sheen}
            d={sheenStarts
              .map(
                (start) =>
                  `M${start} ${face.top}h${SHEEN_WIDTH}L${start + SHEEN_WIDTH - sheenShift} ${face.bottom}h${-SHEEN_WIDTH}Z`,
              )
              .join("")}
          />
        </svg>
        <path
          fill={colors.left}
          stroke={colors.fold}
          strokeWidth={2}
          strokeLinejoin="round"
          d={folds.join("")}
        />
        <path
          fill={colors.top}
          d={`M${outer.left} ${outer.top}H${outer.right}L${face.right} ${face.top}H${face.left}Z`}
        />
        <path
          fill={colors.left}
          d={`M${outer.left} ${outer.top}V${outer.bottom}L${face.left} ${face.bottom}V${face.top}Z`}
        />
        <path
          fill={colors.right}
          d={`M${outer.right} ${outer.top}V${outer.bottom}L${face.right} ${face.bottom}V${face.top}Z`}
        />
        <path
          fill={colors.bottom}
          d={`M${outer.left} ${outer.bottom}H${outer.right}L${face.right} ${face.bottom}H${face.left}Z`}
        />
        {/* 薄くした包みの下には、板の数字が透けて見える。 */}
        {!faded && (
          <ShikakuClues board={board} area={rectangle} ground="wrap" />
        )}
      </svg>
    </span>
  );
}
