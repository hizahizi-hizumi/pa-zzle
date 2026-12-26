import type { CSSProperties } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import {
  BOARD_RIM_PX,
  CELL_UNIT,
  getWallWidth,
} from "@/games/shikaku/ui/board/board-geometry";
import {
  isHorizontalSide,
  type RoomWindow,
} from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";
import { cn } from "@/lib/utils";

type ShikakuOuterWallProps = {
  board: ShikakuBoard;
  windows: readonly RoomWindow[];
};

function getWindowStyle(
  board: ShikakuBoard,
  { side, start, length }: RoomWindow,
): CSSProperties {
  const horizontal = isHorizontalSide(side);
  const [along, across] = horizontal
    ? [board.columns, board.rows]
    : [board.rows, board.columns];
  const startRatio = `${(start / (along * CELL_UNIT)) * 100}%`;
  const lengthRatio = `${(length / (along * CELL_UNIT)) * 100}%`;
  // 外の壁と、その内側に接する部屋の壁を合わせた厚さ。
  const thickness = `calc(${BOARD_RIM_PX}px + ${(getWallWidth(board) / (across * CELL_UNIT)) * 100}%)`;
  return horizontal
    ? {
        left: startRatio,
        width: lengthRatio,
        height: thickness,
        [side]: -BOARD_RIM_PX,
      }
    : {
        top: startRatio,
        height: lengthRatio,
        width: thickness,
        [side]: -BOARD_RIM_PX,
      };
}

/** 完成した家を囲む外の壁。部屋の窓は、合わせた壁の厚さに広げて重ねる。 */
export function ShikakuOuterWall({ board, windows }: ShikakuOuterWallProps) {
  return (
    <span
      aria-hidden="true"
      data-clear-part="outer-wall"
      className="pointer-events-none absolute -inset-2.5"
    >
      {/* 縁の幅より 1px 太くして、盤面との境に細いすき間を見せない。 */}
      <span className="absolute inset-0 border-11 border-play-own" />
      <span className="absolute inset-2.5">
        {windows.map((window) => (
          <span
            key={`${window.side}:${window.start}`}
            className={cn(
              "absolute flex items-center justify-center bg-(--floor-plan-window-lit) bg-clip-content",
              isHorizontalSide(window.side) ? "py-px" : "px-px",
            )}
            style={getWindowStyle(board, window)}
          >
            <span
              className={cn(
                "bg-play-own",
                isHorizontalSide(window.side) ? "h-px w-full" : "h-full w-px",
              )}
            />
          </span>
        ))}
      </span>
    </span>
  );
}
