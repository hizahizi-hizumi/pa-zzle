import type { Ref } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/rooms";
import {
  CELL_UNIT,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import {
  getRoomLayout,
  type RoomSide,
} from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { ShikakuFloor } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuFloor";
import { ShikakuFurniture } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuFurniture";

type ShikakuRoomProps = {
  board: ShikakuBoard;
  room: ShikakuDrawnRectangle & { roomKind: number };
  /** 明かりのついた姿で描く。 */
  lit?: boolean;
  clearStep?: number | null;
  ref?: Ref<SVGSVGElement>;
};

/** 隣の部屋の壁と合わせると、この2倍の太さの1枚の壁に見える。 */
const WALL_WIDTH = 9;
/** 隣の壁との継ぎ目から下の方眼が見えないよう、部屋の外へはみ出して塗る幅。 */
const WALL_BLEED = 3;
const DOOR_LENGTH = 48;
const WINDOW_MAXIMUM_LENGTH = 120;
/** 窓の両側に残す壁の長さ。 */
const WINDOW_MARGIN = 28;
const LIGHT_OPACITY = 0.7;

export function ShikakuRoom({
  board,
  room,
  lit = false,
  clearStep = null,
  ref,
}: ShikakuRoomProps) {
  const layout = getRoomLayout(board, room);
  const left = room.left * CELL_UNIT;
  const top = room.top * CELL_UNIT;
  const width = room.width * CELL_UNIT;
  const height = room.height * CELL_UNIT;
  const right = left + width;
  const bottom = top + height;
  const center = (WALL_WIDTH - WALL_BLEED) / 2;

  /** 壁の帯の一部を、辺に沿った位置と長さで切り出す。 */
  function getWallPart(side: RoomSide, middle: number, length: number) {
    const start = middle - length / 2;
    return side === "top" || side === "bottom"
      ? {
          x: start,
          y: side === "top" ? top : bottom - WALL_WIDTH,
          width: length,
          height: WALL_WIDTH,
        }
      : {
          x: side === "left" ? left : right - WALL_WIDTH,
          y: start,
          width: WALL_WIDTH,
          height: length,
        };
  }

  const { side, row, column } = layout.door;
  const isHorizontal = side === "top" || side === "bottom";
  const door = getWallPart(
    side,
    ((isHorizontal ? column : row) + 0.5) * CELL_UNIT,
    DOOR_LENGTH,
  );
  const windows = layout.windowSides.map((windowSide) => {
    const horizontal = windowSide === "top" || windowSide === "bottom";
    return {
      side: windowSide,
      box: getWallPart(
        windowSide,
        horizontal ? left + width / 2 : top + height / 2,
        Math.min(
          WINDOW_MAXIMUM_LENGTH,
          (horizontal ? width : height) - WINDOW_MARGIN * 2,
        ),
      ),
    };
  });

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 block size-full overflow-visible"
      viewBox={getRectangleViewBox(room)}
      preserveAspectRatio="none"
    >
      <g data-room-part="floor">
        <ShikakuFloor
          board={board}
          room={room}
          roomKind={room.roomKind}
          inset={WALL_WIDTH / 2}
        />
      </g>
      {/* なぞったのと同じように、左上の角から2手に分かれて反対の角で出会う。 */}
      {[
        `M${left - WALL_BLEED} ${top + center}H${right - center}V${bottom + WALL_BLEED}`,
        `M${left + center} ${top - WALL_BLEED}V${bottom - center}H${right + WALL_BLEED}`,
      ].map((path) => (
        <path
          key={path}
          data-room-part="wall"
          className="fill-none stroke-(--floor-plan-wall)"
          strokeWidth={WALL_WIDTH + WALL_BLEED}
          pathLength={1}
          d={path}
        />
      ))}
      <g data-room-part="opening">
        <rect className="fill-(--floor-plan-door)" {...door} />
        {windows.map((window) => (
          <rect
            key={window.side}
            className="fill-(--floor-plan-window)"
            {...window.box}
          />
        ))}
      </g>
      <ShikakuFurniture
        room={room}
        roomKind={room.roomKind}
        spot={layout.furniture}
      />
      {lit && (
        <g data-clear-part="light" data-clear-step={clearStep ?? undefined}>
          <rect
            className="fill-(--floor-plan-light) mix-blend-soft-light"
            opacity={LIGHT_OPACITY}
            x={left + WALL_WIDTH}
            y={top + WALL_WIDTH}
            width={width - WALL_WIDTH * 2}
            height={height - WALL_WIDTH * 2}
          />
          {windows.map((window) => (
            <rect
              key={window.side}
              className="fill-(--floor-plan-window-lit)"
              {...window.box}
            />
          ))}
        </g>
      )}
      <g data-room-part="plate">
        <ShikakuClues board={board} area={room} ground="room" />
      </g>
    </svg>
  );
}
