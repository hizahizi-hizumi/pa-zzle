import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuCellPosition,
} from "@/games/shikaku/puzzle/board";
import type {
  ShikakuRoomKind,
  ShikakuRoomRectangle,
} from "@/games/shikaku/puzzle/rooms";
import {
  CELL_UNIT,
  getInnerSeamPath,
  WALL_WIDTH,
} from "@/games/shikaku/ui/board/board-geometry";
import { floorColors } from "@/games/shikaku/ui/floor-plan-colors";

type ShikakuFloorProps = {
  board: ShikakuBoard;
  room: ShikakuRoomRectangle;
};

/** 1マスの左上の角から始める、床の模様。 */
type FloorPattern = {
  getPath: (position: ShikakuCellPosition) => string;
  /** 省くと面で塗る。 */
  strokeWidth?: number;
};

const SEAM_WIDTH = 4;
/** 壁の下に隠す幅。隣の部屋との継ぎ目に床の色を出さない。 */
const HIDDEN_WIDTH = WALL_WIDTH / 2;

function isEven({ row, column }: ShikakuCellPosition): boolean {
  return (row + column) % 2 === 0;
}

const floorPatterns: Record<ShikakuRoomKind, FloorPattern> = {
  dining: {
    strokeWidth: 4,
    getPath: () => "m0 25h100m-100 25h100m-100 25h100",
  },
  bath: { strokeWidth: 4, getPath: () => "m0 50h100m-50 -50v100" },
  // 長さ0の線の丸い端で、水玉にする。
  bedroom: {
    strokeWidth: 10,
    getPath: () => "m25 25h0m50 0h0m-50 50h0m50 0h0",
  },
  // 1マスを1畳とし、目の向きを変えて並べる。
  tatami: { getPath: (position) => (isEven(position) ? "" : "h100v100h-100z") },
  kitchen: { getPath: () => "h50v50h-50zm50 50h50v50h-50z" },
  sunroom: {
    strokeWidth: 5,
    getPath: () => "m20 0v100m20 -100v100m20 -100v100m20 -100v100",
  },
};

export function ShikakuFloor({ board, room }: ShikakuFloorProps) {
  const colors = floorColors[room.roomKind];
  const pattern = floorPatterns[room.roomKind];
  const lined = pattern.strokeWidth !== undefined;
  const cells = listShikakuRectangleCellIndices(board, room).map((cellIndex) =>
    getShikakuCellPosition(board, cellIndex),
  );
  const box = {
    x: room.left * CELL_UNIT + HIDDEN_WIDTH,
    y: room.top * CELL_UNIT + HIDDEN_WIDTH,
    width: room.width * CELL_UNIT - HIDDEN_WIDTH * 2,
    height: room.height * CELL_UNIT - HIDDEN_WIDTH * 2,
  };
  return (
    // 入れ子の svg の枠で切り、模様を部屋の外へ出さない。
    <svg
      aria-hidden="true"
      {...box}
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
    >
      <rect fill={colors.face} {...box} />
      <path
        fill={lined ? "none" : colors.pattern}
        stroke={lined ? colors.pattern : "none"}
        strokeWidth={pattern.strokeWidth}
        strokeLinecap="round"
        d={cells
          .map(
            (position) =>
              `M${position.column * CELL_UNIT} ${position.row * CELL_UNIT}${pattern.getPath(position)}`,
          )
          .join("")}
      />
      <path
        className="fill-none"
        stroke={colors.seam}
        strokeWidth={SEAM_WIDTH}
        d={getInnerSeamPath(room)}
      />
    </svg>
  );
}
