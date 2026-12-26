import { playPartStyles } from "@/components/play-part-styles";
import type { ShikakuRoomRectangle } from "@/games/shikaku/puzzle/rooms";
import {
  CELL_UNIT,
  getInnerSeamPath,
} from "@/games/shikaku/ui/board/board-geometry";
import { floorColors } from "@/games/shikaku/ui/floor-plan-colors";

type ShikakuFloorProps = { room: ShikakuRoomRectangle };

export function ShikakuFloor({ room }: ShikakuFloorProps) {
  return (
    <>
      <rect
        fill={floorColors[room.roomKind]}
        x={room.left * CELL_UNIT}
        y={room.top * CELL_UNIT}
        width={room.width * CELL_UNIT}
        height={room.height * CELL_UNIT}
      />
      <path className={playPartStyles.rule} d={getInnerSeamPath(room)} />
    </>
  );
}
