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
import { PIECE_INDEX_ATTRIBUTE } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-keyboard";
import { LIFT_MS } from "@/games/play-motion";
import { cn } from "@/lib/utils";

type PackingPuzzlePieceButtonProps = {
  pieceIndex: number;
  /** 手元の並びでの番号。 */
  trayIndex: number;
  shape: PackingPuzzleShape;
  position: PackingPuzzleCell | null;
  placement: PiecePlacement;
  /** 手元にあって運んでいない間だけ渡し、四角の全体で押せるようにする。 */
  slot: TraySlot | null;
  carriedPoint: BoardPoint | null;
  frameCellPx: number;
  pressed: boolean;
  /** 回ることを伝えるために、回りかけて戻る。 */
  nudged: boolean;
  disabled: boolean;
  handlers: PackingPuzzlePieceHandlers;
};

export function PackingPuzzlePieceButton({
  pieceIndex,
  trayIndex,
  shape,
  position,
  placement,
  slot,
  carriedPoint,
  frameCellPx,
  pressed,
  nudged,
  disabled,
  handlers,
}: PackingPuzzlePieceButtonProps) {
  const carried = carriedPoint !== null;
  const shown = carried ? { ...carriedPoint, cellPx: frameCellPx } : placement;
  const box = slot ?? shown;

  return (
    <button
      type="button"
      aria-label={getPieceAccessibleName(trayIndex, shape, position)}
      disabled={disabled}
      data-carried={carried ? "" : undefined}
      {...{ [PIECE_INDEX_ATTRIBUTE]: pieceIndex }}
      className={cn(
        "group/piece absolute touch-none outline-none",
        slot === null && "pointer-events-none",
        // 詰まった隣のピースに、フォーカスの輪郭を隠させない。
        carried ? "z-20 cursor-grabbing" : "cursor-grab focus-visible:z-10",
      )}
      style={{
        left: box.x,
        top: box.y,
        width: slot?.size ?? shape.columnCount * shown.cellPx,
        height: slot?.size ?? shape.rowCount * shown.cellPx,
      }}
      {...handlers}
    >
      <span
        className="pointer-events-none absolute origin-top-left"
        style={{ left: shown.x - box.x, top: shown.y - box.y }}
      >
        <span
          className={cn(
            "block transition-transform ease-settle motion-reduce:transition-none",
            slot !== null && pressed && "motion-safe:scale-106",
            nudged && "packing-piece-nudge",
          )}
          style={{ transitionDuration: `${LIFT_MS}ms` }}
        >
          <PackingPuzzlePieceFace
            shape={shape}
            cellPx={shown.cellPx}
            lifted={carried}
            pressableByShape={slot === null}
          />
        </span>
      </span>
    </button>
  );
}
