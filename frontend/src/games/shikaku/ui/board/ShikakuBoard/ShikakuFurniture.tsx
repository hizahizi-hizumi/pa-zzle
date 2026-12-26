import type { ReactNode } from "react";

import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type {
  ShikakuRoomKind,
  ShikakuRoomRectangle,
} from "@/games/shikaku/puzzle/rooms";
import {
  CELL_UNIT,
  getPixelLength,
  getWallWidth,
} from "@/games/shikaku/ui/board/board-geometry";
import type { FurnitureSpot } from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";

type ShikakuFurnitureProps = {
  board: ShikakuBoard;
  room: ShikakuRoomRectangle;
  spot: FurnitureSpot;
};

/**
 * 真上から見た家具。1マスを100とし、`large` は 200×200、`long` は横長の 200×100 の中に描く。
 */
const furnitureByKind: Record<
  ShikakuRoomKind,
  Record<FurnitureSpot["size"], ReactNode>
> = {
  dining: {
    large: <circle cx={100} cy={100} r={50} />,
    long: <circle cx={100} cy={50} r={29} />,
  },
  bath: {
    large: <rect x={24} y={24} width={152} height={84} rx={36} />,
    long: <rect x={22} y={20} width={156} height={60} rx={28} />,
  },
  bedroom: {
    large: (
      <>
        <rect x={28} y={22} width={144} height={156} rx={6} />
        <path d="M28 66H172" />
      </>
    ),
    long: (
      <>
        <rect x={20} y={20} width={160} height={60} rx={6} />
        <path d="M62 20V80" />
      </>
    ),
  },
  tatami: {
    large: <rect x={62} y={62} width={76} height={76} rx={2} />,
    long: <rect x={62} y={24} width={76} height={52} rx={2} />,
  },
  kitchen: {
    large: (
      <>
        <path d="M22 22H178V70H70V178H22z" />
        <circle cx={46} cy={108} r={14} />
        <circle cx={46} cy={148} r={14} />
      </>
    ),
    long: (
      <>
        <rect x={20} y={22} width={160} height={56} rx={2} />
        <circle cx={114} cy={50} r={14} />
        <circle cx={152} cy={50} r={14} />
      </>
    ),
  },
  sunroom: {
    large: (
      <>
        <circle cx={90} cy={90} r={54} />
        <path d="M90 90V52M90 90L126 78M90 90L112 121M90 90L68 121M90 90L54 78" />
      </>
    ),
    long: (
      <>
        <rect x={20} y={24} width={160} height={52} rx={2} />
        <circle cx={50} cy={50} r={15} />
        <circle cx={100} cy={50} r={15} />
        <circle cx={150} cy={50} r={15} />
      </>
    ),
  },
};

/** 家具と壁の間を空ける、置き場所に対する大きさの比。 */
const SPOT_FILL_RATIO = 0.92;

/** 盤面の端の壁は内側へ寄っているので、接する家具も壁から離す。 */
function getEdgeShift(
  start: number,
  length: number,
  last: number,
  wallWidth: number,
): number {
  return (
    ((start === 0 ? 1 : 0) - (start + length === last ? 1 : 0)) *
    (wallWidth / 4)
  );
}

/** 家具はどれも部屋の角に寄せて置く。右か下の角では、背が壁に付くよう、鏡に映した向きにする。 */
function getSpotTransform(
  board: ShikakuBoard,
  { size, area }: FurnitureSpot,
  room: ShikakuRectangle,
): string {
  const wallWidth = getWallWidth(board);
  const x =
    area.left * CELL_UNIT +
    getEdgeShift(area.left, area.width, board.columns, wallWidth);
  const y =
    area.top * CELL_UNIT +
    getEdgeShift(area.top, area.height, board.rows, wallWidth);
  const atRight = area.left > room.left;
  const atBottom = area.top > room.top;
  const [length, depth] = size === "large" ? [200, 200] : [200, 100];
  const margin = (1 - SPOT_FILL_RATIO) / 2;
  const fitting = `translate(${length * margin} ${depth * margin}) scale(${SPOT_FILL_RATIO})`;
  if (area.height > area.width) {
    // 1×2 の家具は奥行きの向きに対称なので、左右の壁で向きを変えない。
    return `translate(${x + depth} ${y + (atBottom ? length : 0)}) rotate(90) scale(${atBottom ? -1 : 1} 1) ${fitting}`;
  }
  return `translate(${x + (atRight ? length : 0)} ${y + (atBottom ? depth : 0)}) scale(${atRight ? -1 : 1} ${atBottom ? -1 : 1}) ${fitting}`;
}

export function ShikakuFurniture({ board, room, spot }: ShikakuFurnitureProps) {
  return (
    <g
      className="fill-(--floor-plan-furniture) stroke-(--floor-plan-thin-line)"
      strokeWidth={getPixelLength(board)}
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={getSpotTransform(board, spot, room)}
    >
      <g
        data-room-part="furniture"
        className="origin-center [transform-box:fill-box]"
      >
        {furnitureByKind[room.roomKind][spot.size]}
      </g>
    </g>
  );
}
