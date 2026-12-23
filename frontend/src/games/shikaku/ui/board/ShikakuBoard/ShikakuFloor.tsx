import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuCellPosition,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";
import { floorColors } from "@/games/shikaku/ui/floor-plan-colors";

type ShikakuFloorProps = {
  board: ShikakuBoard;
  room: ShikakuRectangle;
  roomKind: number;
  /** 壁の下に隠す幅。隣の部屋との継ぎ目に床の色を出さない。 */
  inset: number;
};

/** 1マスの左上の角から始める、床の模様。マスをまたいで続くように描く。 */
type FloorPattern = {
  getPath: (position: ShikakuCellPosition) => string;
  /** 省くと面で塗る。 */
  strokeWidth?: number;
};

function isEven({ row, column }: ShikakuCellPosition): boolean {
  return (row + column) % 2 === 0;
}

/** 並びは部屋の種類（`roomKind`）の順。 */
const floorPatterns: readonly FloorPattern[] = [
  // 板の間。長さ2マスの板を、半分ずつずらして張る。
  {
    strokeWidth: 4,
    getPath: (position) =>
      isEven(position)
        ? "m0 0h100m-100 50h100m-60 -50v50"
        : "m0 0h100m-100 50h100m-60 0v50",
  },
  // 風呂のタイル。
  {
    strokeWidth: 4,
    getPath: () =>
      "m0 0h100m-100 33.3h100m-100 33.4h100m-100 -66.7v100m33.3 -100v100m33.4 -100v100",
  },
  // 寝室のじゅうたん。長さ0の線の丸い端で、水玉にする。
  {
    strokeWidth: 9,
    getPath: () =>
      "m16.7 16.7h0m33.3 0h0m33.3 0h0m-66.6 33.3h0m33.3 0h0m33.3 0h0m-66.6 33.3h0m33.3 0h0m33.3 0h0",
  },
  // 和室。1マスを1畳とし、目の向きを変えて並べる。
  { getPath: (position) => (isEven(position) ? "" : "h100v100h-100z") },
  // 台所の市松。
  {
    getPath: () =>
      [0, 1, 2, 3]
        .flatMap((row) =>
          [0, 1].map(
            (column) =>
              `m${column * 50 + (row % 2) * 25} ${row * 25}h25v25h-25zm${-column * 50 - (row % 2) * 25} ${-row * 25}`,
          ),
        )
        .join(""),
  },
  // サンルームのすのこ。
  {
    strokeWidth: 5,
    getPath: () => "m12.5 0v100m25 -100v100m25 -100v100m25 -100v100",
  },
];

export function ShikakuFloor({
  board,
  room,
  roomKind,
  inset,
}: ShikakuFloorProps) {
  const colors = floorColors[roomKind % floorColors.length];
  const pattern = floorPatterns[roomKind % floorPatterns.length];
  if (colors === undefined || pattern === undefined) {
    return null;
  }
  const lined = pattern.strokeWidth !== undefined;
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
        d={listShikakuRectangleCellIndices(board, room)
          .map((cellIndex) => {
            const position = getShikakuCellPosition(board, cellIndex);
            return `M${position.column * CELL_UNIT} ${position.row * CELL_UNIT}${pattern.getPath(position)}`;
          })
          .join("")}
      />
    </svg>
  );
}
