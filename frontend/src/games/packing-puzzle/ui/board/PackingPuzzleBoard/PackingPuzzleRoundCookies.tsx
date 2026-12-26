import { memo } from "react";

import type { PackingPuzzleFrame } from "@/games/packing-puzzle/puzzle/board";
import {
  type BoardLayout,
  getTinGeometry,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleRoundCookie } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleRoundCookies/PackingPuzzleRoundCookie";

type PackingPuzzleRoundCookiesProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
};

/** 隣り合う台紙の継ぎ目に、缶の底が細く覗かないよう重ねる長さ（px）。 */
const CARD_OVERLAP_PX = 0.3;

/** 置けないマスに先に詰めてある、台紙に載った丸いクッキー。 */
function PackingPuzzleRoundCookiesArt({
  frame,
  layout,
}: PackingPuzzleRoundCookiesProps) {
  const { rowCount, columnCount, openCells } = frame;
  const filledCells = openCells.flatMap((open, index) =>
    open
      ? []
      : [
          {
            row: Math.floor(index / columnCount),
            column: index % columnCount,
          },
        ],
  );
  const { cellPx } = layout.frame;
  const tin = getTinGeometry(layout, frame);
  const margin = tin.floorMargin / cellPx;
  const overlap = CARD_OVERLAP_PX / cellPx;
  return (
    // 缶の底の角の丸みに沿って、台紙の角を切り落とす。
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute overflow-hidden"
      style={{
        left: tin.rect.x + tin.wall,
        top: tin.rect.y + tin.wall,
        width: tin.rect.width - tin.wall * 2,
        height: tin.rect.height - tin.wall * 2,
        borderRadius: tin.floorCornerRadius,
      }}
      viewBox={`${-margin} ${-margin} ${columnCount + margin * 2} ${rowCount + margin * 2}`}
    >
      {filledCells.map(({ row, column }) => {
        // 缶の壁に接するマスの台紙は、壁との間に底が覗かないよう、壁まで延ばす。
        const left = column === 0 ? -margin : column;
        const top = row === 0 ? -margin : row;
        const right =
          column + 1 + (column === columnCount - 1 ? margin : overlap);
        const bottom = row + 1 + (row === rowCount - 1 ? margin : overlap);
        return (
          <rect
            key={`card-${row},${column}`}
            x={left}
            y={top}
            width={right - left}
            height={bottom - top}
            fill="var(--packing-round-cookie-card)"
          />
        );
      })}
      {filledCells.map(({ row, column }) => (
        <PackingPuzzleRoundCookie
          key={`${row},${column}`}
          row={row}
          column={column}
        />
      ))}
    </svg>
  );
}

export const PackingPuzzleRoundCookies = memo(PackingPuzzleRoundCookiesArt);
