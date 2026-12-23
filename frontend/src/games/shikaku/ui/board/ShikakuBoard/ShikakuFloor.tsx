import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuCellPosition,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuRoomKind } from "@/games/shikaku/puzzle/rooms";
import {
  CELL_UNIT,
  getInnerSeamPath,
} from "@/games/shikaku/ui/board/board-geometry";
import { floorColors } from "@/games/shikaku/ui/floor-plan-colors";

type ShikakuFloorProps = {
  board: ShikakuBoard;
  room: ShikakuRectangle;
  roomKind: ShikakuRoomKind;
  /** 壁の下に隠す幅。隣の部屋との継ぎ目に床の色を出さない。 */
  inset: number;
};

/** 1マスの左上の角から始める、床の模様。 */
type FloorPattern = {
  getPath: (position: ShikakuCellPosition) => string;
  /** 省くと面で塗る。 */
  strokeWidth?: number;
};

const SEAM_WIDTH = 4;

function isEven({ row, column }: ShikakuCellPosition): boolean {
  return (row + column) % 2 === 0;
}

const floorPatterns: Record<ShikakuRoomKind, FloorPattern> = {
  // 食堂の板の間
  0: { strokeWidth: 4, getPath: () => "m0 25h100m-100 25h100m-100 25h100" },
  // 風呂のタイル
  1: { strokeWidth: 4, getPath: () => "m0 50h100m-50 -50v100" },
  // 寝室のじゅうたん。長さ0の線の丸い端で、水玉にする。
  2: {
    strokeWidth: 10,
    getPath: () => "m25 25h0m50 0h0m-50 50h0m50 0h0",
  },
  // 和室。1マスを1畳とし、目の向きを変えて並べる。
  3: { getPath: (position) => (isEven(position) ? "" : "h100v100h-100z") },
  // 台所の市松
  4: { getPath: () => "h50v50h-50zm50 50h50v50h-50z" },
  // サンルームのすのこ
  5: {
    strokeWidth: 5,
    getPath: () => "m20 0v100m20 -100v100m20 -100v100m20 -100v100",
  },
};

export function ShikakuFloor({
  board,
  room,
  roomKind,
  inset,
}: ShikakuFloorProps) {
  const colors = floorColors[roomKind];
  const pattern = floorPatterns[roomKind];
  const lined = pattern.strokeWidth !== undefined;
  const cells = listShikakuRectangleCellIndices(board, room).map((cellIndex) =>
    getShikakuCellPosition(board, cellIndex),
  );
  const box = {
    x: room.left * CELL_UNIT + inset,
    y: room.top * CELL_UNIT + inset,
    width: room.width * CELL_UNIT - inset * 2,
    height: room.height * CELL_UNIT - inset * 2,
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
