import type { ShikakuRoomRectangle } from "@/games/shikaku/puzzle/rooms";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";

type ShikakuWallJointsProps = {
  rooms: readonly ShikakuRoomRectangle[];
};

const JOINT_WIDTH = 6;

/** 隣り合う部屋の壁の継ぎ目から、下の方眼が細く見えないよう、部屋の下に敷く線。 */
export function ShikakuWallJoints({ rooms }: ShikakuWallJointsProps) {
  return (
    <path
      className="fill-none stroke-(--floor-plan-wall)"
      strokeWidth={JOINT_WIDTH}
      d={rooms
        .map(
          ({ top, left, height, width }) =>
            `M${left * CELL_UNIT} ${top * CELL_UNIT}h${width * CELL_UNIT}v${height * CELL_UNIT}h${-width * CELL_UNIT}z`,
        )
        .join("")}
    />
  );
}
