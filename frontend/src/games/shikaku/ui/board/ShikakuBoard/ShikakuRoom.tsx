import type { Ref } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuRoomRectangle } from "@/games/shikaku/puzzle/rooms";
import {
  CELL_UNIT,
  getPixelLength,
  getRectangleViewBox,
  getWallWidth,
} from "@/games/shikaku/ui/board/board-geometry";
import {
  getWallCenter,
  isHorizontalSide,
  type RoomLayout,
  type RoomWindow,
} from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { ShikakuDoorLeaf } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuDoorLeaf";
import { ShikakuFloor } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuFloor";
import { ShikakuFurniture } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuFurniture";
import { ShikakuWalls } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuWalls";

type ShikakuRoomProps = {
  board: ShikakuBoard;
  room: ShikakuRoomRectangle;
  layout: RoomLayout;
  /** 薄く透かす姿で描く。 */
  faded?: boolean;
  /** 明かりのついた姿で描く。 */
  lit?: boolean;
  clearStep?: number | null;
  ref?: Ref<SVGSVGElement>;
};

/** 窓の外側と内側に残す壁の厚みの合計。 */
const WINDOW_SILL_PX = 1.6;
const WINDOW_PANE_PX = 0.9;
const LIGHT_OPACITY = 0.2;

export function ShikakuRoom({
  board,
  room,
  layout,
  faded = false,
  lit = false,
  clearStep = null,
  ref,
}: ShikakuRoomProps) {
  const pixel = getPixelLength(board);
  const wallWidth = getWallWidth(board);
  const left = room.left * CELL_UNIT;
  const top = room.top * CELL_UNIT;
  const width = room.width * CELL_UNIT;
  const height = room.height * CELL_UNIT;

  function getWindowBox(
    { side, start, length }: RoomWindow,
    thickness: number,
  ) {
    const horizontal = isHorizontalSide(side);
    const line = {
      top: room.top,
      bottom: room.top + room.height,
      left: room.left,
      right: room.left + room.width,
    }[side];
    const across =
      getWallCenter(line, horizontal ? board.rows : board.columns, wallWidth) -
      thickness / 2;
    return horizontal
      ? { x: start, y: across, width: length, height: thickness }
      : { x: across, y: start, width: thickness, height: length };
  }

  const windowBox =
    layout.window &&
    getWindowBox(layout.window, wallWidth - WINDOW_SILL_PX * pixel);

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 block size-full overflow-visible"
      viewBox={getRectangleViewBox(room)}
      preserveAspectRatio="none"
    >
      <g data-room-part="floor">
        <ShikakuFloor room={room} />
      </g>
      {layout.furniture && (
        <ShikakuFurniture board={board} room={room} spot={layout.furniture} />
      )}
      {lit && (
        // 混ぜ方は、薄さを変えて動かす要素そのものに付ける。親を動かすと、その間だけ床に混ざらなくなる。
        <rect
          data-clear-part="light"
          data-clear-step={clearStep ?? undefined}
          className="fill-(--floor-plan-light) mix-blend-multiply"
          opacity={LIGHT_OPACITY}
          x={left}
          y={top}
          width={width}
          height={height}
        />
      )}
      <g className="stroke-play-own">
        <ShikakuWalls board={board} segments={layout.walls} />
      </g>
      <g data-room-part="opening">
        {windowBox && (
          <rect className="fill-(--floor-plan-furniture)" {...windowBox} />
        )}
        {lit && windowBox && (
          <rect
            data-clear-part="light"
            data-clear-step={clearStep ?? undefined}
            className="fill-(--floor-plan-window-lit)"
            {...windowBox}
          />
        )}
        {layout.window && (
          <rect
            className="fill-play-own"
            {...getWindowBox(layout.window, WINDOW_PANE_PX * pixel)}
          />
        )}
        {layout.door?.hasLeaf && (
          <ShikakuDoorLeaf board={board} room={room} door={layout.door} />
        )}
      </g>
      {/* 透かした部屋の下には、紙の数字が見える。重ねると、どちらの数字も読めなくなる。 */}
      {!faded && (
        <g data-room-part="clue">
          <ShikakuClues board={board} area={room} ground="room" />
        </g>
      )}
    </svg>
  );
}
