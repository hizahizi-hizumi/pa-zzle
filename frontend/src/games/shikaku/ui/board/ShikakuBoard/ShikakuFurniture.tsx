import type { ReactNode } from "react";

import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import type { ShikakuRoomKind } from "@/games/shikaku/puzzle/rooms";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";
import type { FurnitureSpot } from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";

type ShikakuFurnitureProps = {
  room: ShikakuRectangle;
  roomKind: ShikakuRoomKind;
  spot: FurnitureSpot;
};

/**
 * 真上から見た家具。1マスを100とし、`large` は 200×200、`long` は横長の 200×100、`small` は 100×100 の中に描く。
 */
const furnitureByKind: Record<
  ShikakuRoomKind,
  Record<FurnitureSpot["size"], ReactNode>
> = {
  // 食堂
  0: {
    large: (
      <>
        <circle cx="100" cy="100" r="80" fill="#f6e6c8" />
        <path
          stroke="#a8652f"
          strokeWidth="36"
          strokeLinecap="round"
          d="M100 42h0M100 158h0M42 100h0M158 100h0"
        />
        <circle cx="100" cy="100" r="42" fill="#7a4820" />
        <path
          stroke="#f6e6c8"
          strokeWidth="16"
          strokeLinecap="round"
          d="M100 77h0M100 123h0M77 100h0M123 100h0"
        />
      </>
    ),
    long: (
      <>
        <path
          stroke="#a8652f"
          strokeWidth="26"
          strokeLinecap="round"
          d="M70 27h0M130 27h0M70 73h0M130 73h0"
        />
        <rect x="40" y="30" width="120" height="40" rx="6" fill="#7a4820" />
        <path
          stroke="#f6e6c8"
          strokeWidth="13"
          strokeLinecap="round"
          d="M70 50h0M130 50h0"
        />
      </>
    ),
    small: (
      <>
        <path
          stroke="#a8652f"
          strokeWidth="26"
          strokeLinecap="round"
          d="M24 50h0M76 50h0"
        />
        <circle cx="50" cy="50" r="24" fill="#7a4820" />
        <circle cx="50" cy="50" r="8" fill="#f6e6c8" />
      </>
    ),
  },
  // 風呂
  1: {
    large: (
      <>
        <rect x="22" y="22" width="156" height="86" rx="30" fill="#ffffff" />
        <rect x="34" y="34" width="132" height="62" rx="20" fill="#4fa3c9" />
        <rect x="58" y="126" width="84" height="44" rx="8" fill="#f2a65a" />
      </>
    ),
    long: (
      <>
        <rect x="20" y="18" width="160" height="64" rx="26" fill="#ffffff" />
        <rect x="31" y="29" width="138" height="42" rx="16" fill="#4fa3c9" />
      </>
    ),
    small: (
      <>
        <rect x="26" y="18" width="48" height="18" rx="4" fill="#ffffff" />
        <ellipse cx="50" cy="58" rx="21" ry="25" fill="#ffffff" />
        <ellipse cx="50" cy="60" rx="12" ry="15" fill="#4fa3c9" />
      </>
    ),
  },
  // 寝室
  2: {
    large: (
      <>
        <rect x="32" y="20" width="136" height="158" rx="10" fill="#6d5799" />
        <rect x="40" y="28" width="120" height="50" rx="6" fill="#ffffff" />
        <path
          stroke="#cbbbe2"
          strokeWidth="24"
          strokeLinecap="round"
          d="M58 48h22M120 48h22"
        />
        <rect x="40" y="78" width="120" height="18" fill="#ddd0ef" />
      </>
    ),
    long: (
      <>
        <rect x="20" y="20" width="160" height="60" rx="8" fill="#6d5799" />
        <rect x="27" y="27" width="46" height="46" rx="5" fill="#ffffff" />
        <path
          stroke="#cbbbe2"
          strokeWidth="18"
          strokeLinecap="round"
          d="M43 41v18"
        />
        <rect x="73" y="27" width="16" height="46" fill="#ddd0ef" />
      </>
    ),
    small: (
      <>
        <circle cx="50" cy="66" r="15" fill="#9b86c4" />
        <rect x="20" y="20" width="60" height="34" rx="5" fill="#6d5799" />
        <rect x="37" y="27" width="26" height="17" rx="2" fill="#ffffff" />
      </>
    ),
  },
  // 和室
  3: {
    large: (
      <>
        <path
          fill="#3f6690"
          d="M80 22h40v36h-40zM80 142h40v36h-40zM22 80h36v40h-36zM142 80h36v40h-36z"
        />
        <rect x="64" y="64" width="72" height="72" rx="6" fill="#7a4820" />
        <circle cx="100" cy="100" r="13" fill="#f6e6c8" />
      </>
    ),
    long: (
      <>
        <path fill="#3f6690" d="M20 30h36v40h-36zM144 30h36v40h-36z" />
        <rect x="62" y="27" width="76" height="46" rx="6" fill="#7a4820" />
        <circle cx="100" cy="50" r="11" fill="#f6e6c8" />
      </>
    ),
    small: (
      <>
        <rect x="24" y="24" width="52" height="52" rx="5" fill="#3f6690" />
        <circle cx="50" cy="50" r="6" fill="#f6e6c8" />
      </>
    ),
  },
  // 台所
  4: {
    large: (
      <>
        <path fill="#6f7b85" d="M16 16h168v50h-118v118h-50z" />
        <rect x="100" y="25" width="66" height="32" rx="6" fill="#dfeef5" />
        <path
          stroke="#2f3a44"
          strokeWidth="32"
          strokeLinecap="round"
          d="M41 104h0M41 146h0"
        />
        <rect x="112" y="112" width="60" height="60" rx="8" fill="#e9b04b" />
      </>
    ),
    long: (
      <>
        <rect x="16" y="22" width="168" height="56" rx="5" fill="#6f7b85" />
        <rect x="26" y="33" width="64" height="34" rx="6" fill="#dfeef5" />
        <path
          stroke="#2f3a44"
          strokeWidth="30"
          strokeLinecap="round"
          d="M118 50h0M156 50h0"
        />
      </>
    ),
    small: (
      <>
        <rect x="18" y="24" width="64" height="52" rx="5" fill="#6f7b85" />
        <path
          stroke="#2f3a44"
          strokeWidth="24"
          strokeLinecap="round"
          d="M35 50h0M65 50h0"
        />
      </>
    ),
  },
  // サンルーム
  5: {
    large: (
      <>
        <circle cx="82" cy="82" r="60" fill="#2f7048" />
        <path
          stroke="#5aa569"
          strokeWidth="34"
          strokeLinecap="round"
          d="M82 48h0M114 72h0M102 110h0M62 110h0M50 72h0"
        />
        <circle cx="154" cy="154" r="26" fill="#2f7048" />
        <circle cx="154" cy="154" r="12" fill="#f2c14e" />
      </>
    ),
    long: (
      <>
        <rect x="18" y="24" width="164" height="52" rx="6" fill="#a8652f" />
        <path
          stroke="#2f7048"
          strokeWidth="40"
          strokeLinecap="round"
          d="M46 50h0M100 50h0M154 50h0"
        />
        <path
          stroke="#f2c14e"
          strokeWidth="15"
          strokeLinecap="round"
          d="M46 50h0M100 50h0M154 50h0"
        />
      </>
    ),
    small: (
      <>
        <circle cx="50" cy="50" r="30" fill="#2f7048" />
        <path
          stroke="#5aa569"
          strokeWidth="17"
          strokeLinecap="round"
          d="M50 34h0M64 46h0M58 63h0M42 63h0M36 46h0"
        />
      </>
    ),
  },
};

/** 家具はどれも部屋の角に寄せて置く。右か下の角では、背が壁に付くよう、鏡に映した向きにする。 */
function getSpotTransform(
  { size, area }: FurnitureSpot,
  room: ShikakuRectangle,
): string {
  const x = area.left * CELL_UNIT;
  const y = area.top * CELL_UNIT;
  const atRight = area.left > room.left;
  const atBottom = area.top > room.top;
  const [length, depth] =
    size === "large" ? [200, 200] : size === "long" ? [200, 100] : [100, 100];
  if (area.height > area.width) {
    return `translate(${x + (atRight ? 0 : depth)} ${y + (atBottom ? length : 0)}) rotate(90) scale(${atBottom ? -1 : 1} ${atRight ? -1 : 1})`;
  }
  return `translate(${x + (atRight ? length : 0)} ${y + (atBottom ? depth : 0)}) scale(${atRight ? -1 : 1} ${atBottom ? -1 : 1})`;
}

export function ShikakuFurniture({
  room,
  roomKind,
  spot,
}: ShikakuFurnitureProps) {
  return (
    <g fill="none" transform={getSpotTransform(spot, room)}>
      <g
        data-room-part="furniture"
        className="origin-center [transform-box:fill-box]"
      >
        {furnitureByKind[roomKind][spot.size]}
      </g>
    </g>
  );
}
