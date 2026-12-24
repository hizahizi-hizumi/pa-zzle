import type { ReactNode, Ref } from "react";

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

/** マスの縁から面までの間。面を置く側の余白 `0.2cqw` と同じ大きさにする。 */
const TILE_GAP = 0.2;

/** 数字はタイル幅の約 3 分の 1 にする。`cqw` は盤面の container を基準にする。 */
const tileNumberClassByBoardSize: Record<SlidePuzzleBoardSize, string> = {
  3: "text-[11.5cqw]",
  4: "text-[8.4cqw]",
  5: "text-[6.4cqw]",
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
  const faceSide = cellSide - 2 * TILE_GAP;

  return (
    <span
      ref={ref}
      className={cn(
        "relative flex size-full items-center justify-center rounded-[0.4cqw] font-sans leading-none font-medium transition-[filter] duration-(--duration-fast) group-focus-visible:outline-2 group-focus-visible:-outline-offset-4 group-focus-visible:outline-ring group-active:brightness-92",
        slidePuzzleToneClassNames.tile,
        tileNumberClassByBoardSize[boardSize],
      )}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 size-full"
        // 隣のタイルと線がつながるよう、縮めずに、面に隠れる縁の分だけ切り取る。
        viewBox={`${left + TILE_GAP} ${top + TILE_GAP} ${faceSide} ${faceSide}`}
      >
        <circle
          className={cn("fill-none", slidePuzzleToneClassNames.ringStroke)}
          cx={RING_CENTER}
          cy={RING_CENTER}
          r={ringRadiusByBoardSize[boardSize]}
          strokeWidth={RING_STROKE_WIDTH}
        />
      </svg>
      <span className="relative">{tile}</span>
      {children}
    </span>
  );
}
