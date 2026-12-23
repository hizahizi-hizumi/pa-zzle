import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import type {
  BoardRect,
  PiecePlacement,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  COOKIE_CRINKLE_WIDTH_CELLS,
  COOKIE_EDGE_INSET_CELLS,
  createCrinkledOutlinePath,
} from "@/games/packing-puzzle/ui/board/cell-outline";

type PackingPuzzleSheetProps = {
  tray: BoardRect;
  /** 手元を離れたクッキーの、元の場所。 */
  leftCookies: readonly {
    pieceIndex: number;
    shape: PackingPuzzleShape;
    placement: PiecePlacement;
  }[];
};

const SHADOW_OFFSET_PX = { x: 3, y: 4 } as const;
const LIP_PX = 4;
const CORNER_RADIUS_PX = 12;

/** 紙を敷いた天板。クッキーを取った所には、焼き跡が残る。 */
export function PackingPuzzleSheet({
  tray: { x, y, width, height },
  leftCookies,
}: PackingPuzzleSheetProps) {
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{ left: x, top: y, width, height }}
    >
      <rect
        x={SHADOW_OFFSET_PX.x}
        y={SHADOW_OFFSET_PX.y}
        width={width}
        height={height}
        rx={CORNER_RADIUS_PX}
        fill="var(--packing-shadow)"
      />
      <rect
        width={width}
        height={height}
        rx={CORNER_RADIUS_PX}
        fill="var(--packing-sheet)"
      />
      <rect
        x={LIP_PX}
        y={LIP_PX}
        width={width - LIP_PX * 2}
        height={height - LIP_PX * 2}
        rx={CORNER_RADIUS_PX - LIP_PX}
        fill="var(--packing-sheet-paper)"
      />
      {leftCookies.map(({ pieceIndex, shape, placement }) => (
        <path
          key={pieceIndex}
          d={createCrinkledOutlinePath(
            shape.cells,
            COOKIE_EDGE_INSET_CELLS,
            COOKIE_CRINKLE_WIDTH_CELLS,
          )}
          transform={`translate(${placement.x - x} ${placement.y - y}) scale(${placement.cellPx})`}
          fill="var(--packing-sheet-trace)"
        />
      ))}
    </svg>
  );
}
