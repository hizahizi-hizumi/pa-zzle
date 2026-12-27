import { type CSSProperties, useRef, useState } from "react";

import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import type {
  BoardPoint,
  PiecePlacement,
  TraySlot,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { usePieceMotion } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-piece-motion";
import type { PieceTurnHint } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-turn-hint";
import { PackingPuzzlePieceFace } from "@/games/packing-puzzle/ui/board/PackingPuzzlePieceFace";
import { getPieceAccessibleName } from "@/games/packing-puzzle/ui/board/piece-accessible-name";
import type { PackingPuzzlePieceHandlers } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-input";
import { PIECE_INDEX_ATTRIBUTE } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-keyboard";
import { cn } from "@/lib/utils";

type PackingPuzzlePieceButtonProps = {
  pieceIndex: number;
  /** 手元の並びでの番号。 */
  trayIndex: number;
  shape: PackingPuzzleShape;
  /** 全部詰まって、白く照らされている。 */
  packed: boolean;
  /** 最後のピースが置かれてから、照らされるまでの時間。初めから詰まっている盤面のように、照らす動きを見せなければ `null`。 */
  packedDelayMs: number | null;
  position: PackingPuzzleCell | null;
  placement: PiecePlacement;
  /** 手元にあって運んでいない間だけ渡し、四角の全体で押せるようにする。 */
  slot: TraySlot | null;
  carriedPoint: BoardPoint | null;
  frameCellPx: number;
  pressed: boolean;
  turnHint: PieceTurnHint | null;
  operation: PackingPuzzleOperation | null;
  disabled: boolean;
  handlers: PackingPuzzlePieceHandlers;
  placeDurationMs: number;
};

const ARRIVAL_STAGGER_MS = 45;

export function PackingPuzzlePieceButton({
  pieceIndex,
  trayIndex,
  shape,
  packed,
  packedDelayMs,
  position,
  placement,
  slot,
  carriedPoint,
  frameCellPx,
  pressed,
  turnHint,
  operation,
  disabled,
  handlers,
  placeDurationMs,
}: PackingPuzzlePieceButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const faceRef = useRef<HTMLSpanElement>(null);
  const turnRef = useRef<HTMLSpanElement>(null);
  // 回した直後も傾けたままだと、回り切っていないように見える。
  const [tiltsOnHover, setTiltsOnHover] = useState(true);
  const carried = carriedPoint !== null;
  const shown = carried ? { ...carriedPoint, cellPx: frameCellPx } : placement;
  const box = slot ?? shown;
  usePieceMotion({
    buttonRef,
    faceRef,
    turnRef,
    placement: shown,
    positionKey: position === null ? "" : `${position.row},${position.column}`,
    carried,
    operation: operation?.pieceIndex === pieceIndex ? operation : null,
    placeDurationMs,
  });

  return (
    <button
      ref={buttonRef}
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
      onClick={(event) => {
        setTiltsOnHover(false);
        handlers.onClick(event);
      }}
      onPointerLeave={() => setTiltsOnHover(true)}
    >
      <span
        ref={faceRef}
        className={cn(
          "pointer-events-none absolute origin-top-left",
          packed && "packing-piece-packed",
          packedDelayMs !== null && "packing-piece-lighting",
        )}
        style={
          {
            left: shown.x - box.x,
            top: shown.y - box.y,
            "--packing-packed-delay": `${packedDelayMs ?? 0}ms`,
          } as CSSProperties
        }
      >
        <span
          ref={turnRef}
          className={cn(
            "block transition-transform duration-(--duration-fast) motion-reduce:transition-none",
            // 押すと右へ傾いて浮き、離すと回ることを先に見せる。
            slot !== null &&
              tiltsOnHover &&
              "motion-safe:[@media(hover:hover)]:group-hover/piece:rotate-4",
            slot !== null &&
              pressed &&
              "motion-safe:rotate-12 motion-safe:scale-110",
            turnHint?.type === "arrival" && "packing-piece-arrival",
            turnHint?.type === "nudge" && "packing-piece-nudge",
          )}
          style={
            turnHint?.type === "arrival"
              ? { animationDelay: `${turnHint.order * ARRIVAL_STAGGER_MS}ms` }
              : undefined
          }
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
