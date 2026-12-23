import { memo } from "react";

import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import {
  COOKIE_CRINKLE_WIDTH_CELLS,
  COOKIE_EDGE_INSET_CELLS,
  createCrinkledOutlinePath,
  createStraightOutlinePath,
} from "@/games/packing-puzzle/ui/board/cell-outline";
import { CookieMixInPattern } from "@/games/packing-puzzle/ui/board/PackingPuzzleCookie/CookieMixInPattern";
import type { CookieDough } from "@/games/packing-puzzle/ui/packing-puzzle-colors";

type PackingPuzzleCookieProps = {
  shape: PackingPuzzleShape;
  cellPx: number;
  dough: CookieDough;
  /** `lifted`: 持ち上げている。`packed`: 缶に詰めてある。 */
  state?: "resting" | "lifted" | "packed";
  /** 外接する四角の空いた所ではなく、菓子の上だけで押させる。 */
  pressableByShape?: boolean;
};

const TOASTED_INSET_CELLS = 0.135;
const FACE_INSET_CELLS = 0.2;
const FACE_CORNER_RADIUS_CELLS = 0.1;
const HOLE_RADIUS_CELLS = 0.06;
/** 隣り合うクッキーの影の間に、紙の線が覗かないだけの重なり。 */
const NEST_BLEED_CELLS = 0.012;
const FOCUS_RING_WIDTH_CELLS = 0.22;
const SHADOW_OFFSETS = { resting: "0.045 0.065", lifted: "0.12 0.18" };

/** 型で抜いて焼いたクッキー。1マスに1つの焼き穴で、マスの数を数えられる。 */
function PackingPuzzleCookieArt({
  shape,
  cellPx,
  dough,
  state = "resting",
  pressableByShape = false,
}: PackingPuzzleCookieProps) {
  const { rowCount, columnCount, cells } = shape;
  const edgePath = createCrinkledOutlinePath(
    cells,
    COOKIE_EDGE_INSET_CELLS,
    COOKIE_CRINKLE_WIDTH_CELLS,
  );
  return (
    <svg
      aria-hidden="true"
      className="block overflow-visible"
      width={columnCount * cellPx}
      height={rowCount * cellPx}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <g className="pointer-events-none">
        {state === "packed" ? (
          // 詰まった所では、波の谷から缶の紙ではなく影が見える。
          <path
            d={createStraightOutlinePath(cells, -NEST_BLEED_CELLS)}
            fill="var(--packing-nest)"
          />
        ) : (
          <path
            d={edgePath}
            transform={`translate(${SHADOW_OFFSETS[state]})`}
            fill="var(--packing-shadow)"
          />
        )}
        <path
          d={edgePath}
          className="hidden group-focus-visible/cookie:inline"
          fill="none"
          stroke="var(--packing-focus)"
          strokeWidth={FOCUS_RING_WIDTH_CELLS}
          strokeLinejoin="round"
        />
      </g>
      <path
        d={edgePath}
        fill={dough.edge}
        className={pressableByShape ? "pointer-events-auto" : undefined}
      />
      <g className="pointer-events-none">
        <path
          d={createCrinkledOutlinePath(
            cells,
            TOASTED_INSET_CELLS,
            COOKIE_CRINKLE_WIDTH_CELLS,
          )}
          fill={dough.toasted}
        />
        <path
          d={createStraightOutlinePath(
            cells,
            FACE_INSET_CELLS + FACE_CORNER_RADIUS_CELLS,
          )}
          fill={dough.face}
          stroke={dough.face}
          strokeWidth={FACE_CORNER_RADIUS_CELLS * 2}
          strokeLinejoin="round"
        />
        {dough.mixIn !== null && (
          <CookieMixInPattern cells={cells} mixIn={dough.mixIn} />
        )}
        {cells.map(({ row, column }) => (
          <circle
            key={`${row},${column}`}
            cx={column + 0.5}
            cy={row + 0.5}
            r={HOLE_RADIUS_CELLS}
            fill={dough.hole}
          />
        ))}
      </g>
    </svg>
  );
}

export const PackingPuzzleCookie = memo(PackingPuzzleCookieArt);
