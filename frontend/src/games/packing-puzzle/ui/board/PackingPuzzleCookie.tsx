import { memo } from "react";

import {
  PLAY_LIFTED_SHADOW,
  playPartStyles,
} from "@/components/play-part-styles";
import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import { createCookieOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";
import type { CookieDough } from "@/games/packing-puzzle/ui/packing-puzzle-colors";
import { cn } from "@/lib/utils";

type PackingPuzzleCookieProps = {
  shape: PackingPuzzleShape;
  cellPx: number;
  dough: CookieDough;
  lifted?: boolean;
  /** 外接する四角の空いた所ではなく、菓子の上だけで押させる。 */
  pressableByShape?: boolean;
};

const FOCUS_RING_WIDTH_CELLS = 0.22;

function createDotPath(x: number, y: number, radius: number): string {
  return `M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0Z`;
}

/** 1マスの中央から見た印の形。 */
const markPaths = {
  hole: createDotPath(0, 0, 0.075),
  core: createDotPath(0, 0, 0.15),
  chips: "M-0.15 -0.04l0.19 -0.1 0.11 0.17 -0.19 0.1Z",
  sesame: [
    createDotPath(-0.13, -0.1, 0.062),
    createDotPath(0.14, -0.03, 0.062),
    createDotPath(-0.03, 0.15, 0.062),
  ].join(""),
} as const;

function PackingPuzzleCookieArt({
  shape: { rowCount, columnCount, cells },
  cellPx,
  dough,
  lifted = false,
  pressableByShape = false,
}: PackingPuzzleCookieProps) {
  const outlinePath = createCookieOutlinePath(cells);
  return (
    <svg
      aria-hidden="true"
      className="block overflow-visible"
      width={columnCount * cellPx}
      height={rowCount * cellPx}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
      style={
        lifted
          ? {
              filter: PLAY_LIFTED_SHADOW,
            }
          : undefined
      }
    >
      <path
        d={outlinePath}
        className="pointer-events-none hidden group-focus-visible/cookie:inline"
        fill="none"
        stroke="var(--packing-focus)"
        strokeWidth={FOCUS_RING_WIDTH_CELLS}
        strokeLinejoin="round"
      />
      <path
        data-cookie-outline=""
        d={outlinePath}
        strokeLinejoin="round"
        className={cn(
          playPartStyles.touch,
          pressableByShape && "pointer-events-auto",
        )}
        style={{ fill: dough.face }}
      />
      {cells.map(({ row, column }) => (
        <path
          key={`${row},${column}`}
          d={markPaths[dough.mixIn ?? "hole"]}
          transform={`translate(${column + 0.5} ${row + 0.5})`}
          fill={dough.mark}
          className="pointer-events-none"
        />
      ))}
    </svg>
  );
}

export const PackingPuzzleCookie = memo(PackingPuzzleCookieArt);
