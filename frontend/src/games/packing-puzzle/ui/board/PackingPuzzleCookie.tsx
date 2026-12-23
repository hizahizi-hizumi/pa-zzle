import { memo } from "react";

import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import {
  COOKIE_CRINKLE_WIDTH_CELLS,
  COOKIE_EDGE_INSET_CELLS,
  createCrinkledOutlinePath,
  createStraightOutlinePath,
} from "@/games/packing-puzzle/ui/board/cell-outline";
import type { CookieIcing } from "@/games/packing-puzzle/ui/packing-puzzle-colors";

type PackingPuzzleCookieProps = {
  shape: PackingPuzzleShape;
  cellPx: number;
  icing: CookieIcing;
  /** 持ち上げている間は、影を遠くへ落とす。 */
  lifted?: boolean;
  /** 外接する四角の空いた所ではなく、菓子の上だけで押させる。 */
  pressableByShape?: boolean;
};

const DOUGH_INSET_CELLS = 0.125;
const ICING_INSET_CELLS = 0.21;
const ICING_CORNER_RADIUS_CELLS = 0.11;
const PIPING_INSET_CELLS = 0.285;
const PIPING_WIDTH_CELLS = 0.06;
const PEARL_RADIUS_CELLS = 0.095;
const RESTING_SHADOW_OFFSET = "0.035 0.05";
const LIFTED_SHADOW_OFFSET = "0.12 0.18";
const FOCUS_RING_WIDTH_CELLS = 0.22;

/** 上からアイシングをかけたクッキー。1マスに1粒のアラザンで、マスの数を数えられる。 */
function PackingPuzzleCookieArt({
  shape,
  cellPx,
  icing,
  lifted = false,
  pressableByShape = false,
}: PackingPuzzleCookieProps) {
  const { rowCount, columnCount, cells } = shape;
  const icingPath = createStraightOutlinePath(
    cells,
    ICING_INSET_CELLS + ICING_CORNER_RADIUS_CELLS,
  );
  const edgePath = createCrinkledOutlinePath(
    cells,
    COOKIE_EDGE_INSET_CELLS,
    COOKIE_CRINKLE_WIDTH_CELLS,
  );
  const shadowOffset = lifted ? LIFTED_SHADOW_OFFSET : RESTING_SHADOW_OFFSET;
  const icingStroke = {
    strokeWidth: ICING_CORNER_RADIUS_CELLS * 2,
    strokeLinejoin: "round",
  } as const;
  const glossCell = cells[0]!;
  return (
    <svg
      aria-hidden="true"
      className="block overflow-visible"
      width={columnCount * cellPx}
      height={rowCount * cellPx}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <g className="pointer-events-none">
        <path
          d={edgePath}
          transform={`translate(${shadowOffset})`}
          fill="var(--packing-shadow)"
        />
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
        fill="var(--packing-dough-baked)"
        className={pressableByShape ? "pointer-events-auto" : undefined}
      />
      <g className="pointer-events-none">
        <path
          d={createCrinkledOutlinePath(
            cells,
            DOUGH_INSET_CELLS,
            COOKIE_CRINKLE_WIDTH_CELLS,
          )}
          fill="var(--packing-dough)"
        />
        <path
          d={icingPath}
          transform="translate(0.03 0.04)"
          fill="var(--packing-icing-shade)"
          stroke="var(--packing-icing-shade)"
          {...icingStroke}
        />
        <path
          d={icingPath}
          fill={`var(--packing-${icing.color})`}
          stroke={`var(--packing-${icing.color})`}
          {...icingStroke}
        />
        {icing.piping !== null && (
          <path
            d={createStraightOutlinePath(cells, PIPING_INSET_CELLS)}
            fill="none"
            stroke={`var(--packing-${icing.piping})`}
            strokeWidth={PIPING_WIDTH_CELLS}
            strokeLinejoin="round"
          />
        )}
        <path
          d={`M${glossCell.column + 0.3} ${glossCell.row + 0.5}v-0.1q0-0.1 0.1-0.1h0.16`}
          fill="none"
          stroke="var(--packing-gloss)"
          strokeWidth={0.06}
          strokeLinecap="round"
        />
        {cells.map(({ row, column }) => (
          <g key={`${row},${column}`}>
            <circle
              cx={column + 0.515}
              cy={row + 0.525}
              r={PEARL_RADIUS_CELLS}
              fill="var(--packing-pearl-shade)"
            />
            <circle
              cx={column + 0.5}
              cy={row + 0.5}
              r={PEARL_RADIUS_CELLS}
              fill="var(--packing-pearl)"
            />
            <circle
              cx={column + 0.47}
              cy={row + 0.47}
              r={PEARL_RADIUS_CELLS / 3}
              fill="var(--packing-gloss)"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

export const PackingPuzzleCookie = memo(PackingPuzzleCookieArt);
