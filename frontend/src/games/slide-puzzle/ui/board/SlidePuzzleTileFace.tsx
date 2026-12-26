import type { ReactNode, Ref } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import {
  getSlidePuzzleColumn,
  getSlidePuzzleRow,
  type SlidePuzzleBoardSize,
  type SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import {
  RING_CANVAS_SIZE,
  RING_CENTER,
  RING_STROKE_WIDTH,
  ringRadiusByBoardSize,
} from "@/games/slide-puzzle/ui/board/ring";
import { slidePuzzleToneClassNames } from "@/games/slide-puzzle/ui/slide-puzzle-tone";
import { cn } from "@/lib/utils";

/** 数字はタイル幅の4 割弱にする。`cqw` は盤面の container を基準にする。 */
const tileNumberClassByBoardSize: Record<SlidePuzzleBoardSize, string> = {
  3: "font-normal text-[12.44cqw]",
  4: "font-medium text-[9.33cqw]",
  5: "text-[7.26cqw]",
};

type SlidePuzzleTileFaceProps = {
  tile: SlidePuzzleTile;
  boardSize: SlidePuzzleBoardSize;
  ref?: Ref<HTMLSpanElement>;
  children?: ReactNode;
};

export function SlidePuzzleTileFace({
  tile,
  boardSize,
  ref,
  children,
}: SlidePuzzleTileFaceProps) {
  const goalIndex = tile - 1;
  const cellSide = RING_CANVAS_SIZE / boardSize;
  const left = getSlidePuzzleColumn(goalIndex, boardSize) * cellSide;
  const top = getSlidePuzzleRow(goalIndex, boardSize) * cellSide;

  return (
    <span
      ref={ref}
      className={cn(
        "relative flex size-full items-center justify-center rounded-md bg-play-touch transition-[filter] duration-(--duration-fast) group-focus-visible:outline-2 group-focus-visible:-outline-offset-4 group-focus-visible:outline-play-given group-active:brightness-92",
        playPartStyles.given,
        tileNumberClassByBoardSize[boardSize],
        "leading-none",
      )}
    >
      {/* 隣のタイルと線がつながるよう、マスの大きさのまま描き、面からはみ出す縁を切り落とす。 */}
      <span className="absolute inset-0 overflow-hidden rounded-[inherit]">
        <svg
          aria-hidden="true"
          className="absolute -top-(--tile-gap) -left-(--tile-gap) size-[calc(100%+2*var(--tile-gap))]"
          viewBox={`${left} ${top} ${cellSide} ${cellSide}`}
        >
          <circle
            className={cn("fill-none", slidePuzzleToneClassNames.ringStroke)}
            cx={RING_CENTER}
            cy={RING_CENTER}
            r={ringRadiusByBoardSize[boardSize]}
            strokeWidth={RING_STROKE_WIDTH}
          />
        </svg>
      </span>
      <span className="relative">{tile}</span>
      {children}
    </span>
  );
}
