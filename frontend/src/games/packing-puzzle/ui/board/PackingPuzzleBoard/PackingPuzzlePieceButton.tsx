import type { ReactNode } from "react";

import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import type {
  BoardPoint,
  PiecePlacement,
  TraySlot,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzlePieceFace } from "@/games/packing-puzzle/ui/board/PackingPuzzlePieceFace";
import { getPieceAccessibleName } from "@/games/packing-puzzle/ui/board/piece-accessible-name";
import type { PackingPuzzlePieceHandlers } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-input";
import { cn } from "@/lib/utils";

type PackingPuzzlePieceButtonProps = {
  pieceIndex: number;
  shape: PackingPuzzleShape;
  position: PackingPuzzleCell | null;
  placement: PiecePlacement;
  /** 手元にあって運んでいない間だけ渡し、四角の全体で押せるようにする。 */
  slot: TraySlot | null;
  draggedPoint: BoardPoint | null;
  frameCellPx: number;
  disabled: boolean;
  handlers: PackingPuzzlePieceHandlers;
  overlay: ReactNode;
};

export function PackingPuzzlePieceButton({
  pieceIndex,
  shape,
  position,
  placement,
  slot,
  draggedPoint,
  frameCellPx,
  disabled,
  handlers,
  overlay,
}: PackingPuzzlePieceButtonProps) {
  const face =
    draggedPoint === null
      ? placement
      : { ...draggedPoint, cellPx: frameCellPx };
  const box = slot ?? face;
  return (
    <button
      type="button"
      aria-label={getPieceAccessibleName(pieceIndex, shape, position)}
      disabled={disabled}
      data-dragging={draggedPoint === null ? undefined : ""}
      className={cn(
        "absolute touch-none rounded-sm",
        slot === null && "pointer-events-none",
        draggedPoint !== null && "z-10",
      )}
      style={{
        left: box.x,
        top: box.y,
        width: slot?.size ?? shape.columnCount * face.cellPx,
        height: slot?.size ?? shape.rowCount * face.cellPx,
      }}
      {...handlers}
    >
      <span
        className="absolute"
        style={{ left: face.x - box.x, top: face.y - box.y }}
      >
        <PackingPuzzlePieceFace shape={shape} cellPx={face.cellPx} />
      </span>
      {overlay}
    </button>
  );
}
