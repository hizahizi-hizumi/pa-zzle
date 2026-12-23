import { memo } from "react";

import type { PackingPuzzleFrame } from "@/games/packing-puzzle/puzzle/board";
import type { BoardLayout } from "@/games/packing-puzzle/ui/board/board-geometry";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";
import { PackingPuzzleRoundCookie } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/PackingPuzzleRoundCookies/PackingPuzzleRoundCookie";

type PackingPuzzleRoundCookiesProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
};

const CARD_CORNER_RADIUS_CELLS = 0.1;

/** 置けないマスに先に詰めてある、台紙に載った丸いクッキー。 */
function PackingPuzzleRoundCookiesArt({
  frame: { rowCount, columnCount, openCells },
  layout,
}: PackingPuzzleRoundCookiesProps) {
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
  const { x, y, cellPx } = layout.frame;
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={{
        left: x,
        top: y,
        width: columnCount * cellPx,
        height: rowCount * cellPx,
      }}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      {filledCells.length > 0 && (
        <path
          d={createStraightOutlinePath(filledCells, CARD_CORNER_RADIUS_CELLS)}
          fillRule="evenodd"
          fill="var(--packing-round-cookie-card)"
          stroke="var(--packing-round-cookie-card)"
          strokeWidth={CARD_CORNER_RADIUS_CELLS * 2}
          strokeLinejoin="round"
        />
      )}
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
