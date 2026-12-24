import type { BoardRect } from "@/games/packing-puzzle/ui/board/board-geometry";

type PackingPuzzleSheetProps = {
  tray: BoardRect;
};

const SHADOW_OFFSET_PX = { x: 3, y: 4 } as const;
const LIP_PX = 3;
const CORNER_RADIUS_PX = 12;

/** 焼き上がったクッキーを載せた天板。手元のピースを置く所。 */
export function PackingPuzzleSheet({
  tray: { x, y, width, height },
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
        fill="var(--packing-sheet-lip)"
      />
      <rect
        x={LIP_PX}
        y={LIP_PX}
        width={width - LIP_PX * 2}
        height={height - LIP_PX * 2}
        rx={CORNER_RADIUS_PX - LIP_PX}
        fill="var(--packing-sheet)"
      />
    </svg>
  );
}
