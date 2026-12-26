import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuRoomRectangle } from "@/games/shikaku/puzzle/rooms";
import {
  CELL_UNIT,
  getPixelLength,
  getWallWidth,
} from "@/games/shikaku/ui/board/board-geometry";
import {
  isHorizontalSide,
  type RoomDoor,
  WALL_OPENING_LENGTH,
} from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";

type ShikakuDoorLeafProps = {
  board: ShikakuBoard;
  room: ShikakuRoomRectangle;
  door: RoomDoor;
};

const LEAF_THICKNESS_PX = 1.6;

/** 部屋の中へ開いた戸と、開く跡。部屋の角に近い側を軸にして、開いた戸を壁に沿わせる。 */
export function ShikakuDoorLeaf({ board, room, door }: ShikakuDoorLeafProps) {
  const pixel = getPixelLength(board);
  const thickness = LEAF_THICKNESS_PX * pixel;
  const horizontal = isHorizontalSide(door.side);
  const [index, start, length] = horizontal
    ? [door.column, room.left, room.width]
    : [door.row, room.top, room.height];
  const atFarSide = door.side === "bottom" || door.side === "right";
  const inward = atFarSide ? -1 : 1;
  const wallCenter =
    ((horizontal ? door.row : door.column) + (atFarSide ? 1 : 0)) * CELL_UNIT;
  const middle = (index + 0.5) * CELL_UNIT;
  const hingeDirection =
    length === 1 || index - start < (length - 1) / 2 ? -1 : 1;
  const hinge = middle + (hingeDirection * WALL_OPENING_LENGTH) / 2;
  const latch = middle - (hingeDirection * WALL_OPENING_LENGTH) / 2;
  const leafSide = hinge - hingeDirection * thickness;
  const wallFace = wallCenter + (inward * getWallWidth(board)) / 2;
  const leafEnd = wallFace + inward * WALL_OPENING_LENGTH;
  const sweep = (horizontal ? 1 : -1) * hingeDirection * inward > 0 ? 1 : 0;

  function point(along: number, across: number): string {
    return horizontal ? `${along} ${across}` : `${across} ${along}`;
  }

  return (
    <>
      <path
        className="fill-none stroke-(--floor-plan-thin-line)"
        strokeWidth={pixel}
        d={`M${point(latch, wallFace)}A${point(WALL_OPENING_LENGTH - thickness, WALL_OPENING_LENGTH)} 0 0 ${sweep} ${point(leafSide, leafEnd)}`}
      />
      <path
        className="fill-play-own"
        d={`M${point(leafSide, wallCenter)}L${point(hinge, wallCenter)}L${point(hinge, leafEnd)}L${point(leafSide, leafEnd)}z`}
      />
    </>
  );
}
