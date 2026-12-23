import { Suspense, useRef, useState } from "react";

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
import { useCookieMotion } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-cookie-motion";
import type { PieceTurnHint } from "@/games/packing-puzzle/ui/board/PackingPuzzleBoard/use-turn-hint";
import { PackingPuzzleCookie } from "@/games/packing-puzzle/ui/board/PackingPuzzleCookie";
import { getPieceAccessibleName } from "@/games/packing-puzzle/ui/board/piece-accessible-name";
import type { PackingPuzzlePieceHandlers } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-input";
import { PIECE_INDEX_ATTRIBUTE } from "@/games/packing-puzzle/ui/board/use-packing-puzzle-keyboard";
import type { CookieIcing } from "@/games/packing-puzzle/ui/packing-puzzle-colors";
import { useTurnCount } from "@/games/packing-puzzle/ui/world-prototype/use-turn-count";
import { usePrototypeWorld } from "@/games/packing-puzzle/ui/world-prototype/world-store";
import { cn } from "@/lib/utils";

type PackingPuzzlePieceButtonProps = {
  pieceIndex: number;
  /** 手元の並びでの番号。 */
  trayIndex: number;
  shape: PackingPuzzleShape;
  icing: CookieIcing;
  position: PackingPuzzleCell | null;
  placement: PiecePlacement;
  /** 手元にあって運んでいない間だけ渡し、四角の全体で押せるようにする。 */
  slot: TraySlot | null;
  carriedPoint: BoardPoint | null;
  frameCellPx: number;
  rotation: number;
  cleared: boolean;
  pressed: boolean;
  turnHint: PieceTurnHint | null;
  operation: PackingPuzzleOperation | null;
  disabled: boolean;
  handlers: PackingPuzzlePieceHandlers;
  placeDurationMs?: number;
};

const ARRIVAL_STAGGER_MS = 45;

export function PackingPuzzlePieceButton({
  pieceIndex,
  trayIndex,
  shape,
  icing,
  position,
  placement,
  slot,
  carriedPoint,
  frameCellPx,
  rotation,
  cleared,
  pressed,
  turnHint,
  operation,
  disabled,
  handlers,
  placeDurationMs,
}: PackingPuzzlePieceButtonProps) {
  const world = usePrototypeWorld();
  const turnCount = useTurnCount(
    rotation,
    operation?.type === "turned" && operation.pieceIndex === pieceIndex
      ? operation.id
      : null,
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const faceRef = useRef<HTMLSpanElement>(null);
  const turnRef = useRef<HTMLSpanElement>(null);
  // 回した直後も傾けたままだと、回り切っていないように見える。
  const [tiltsOnHover, setTiltsOnHover] = useState(true);
  const carried = carriedPoint !== null;
  const shown = carried ? { ...carriedPoint, cellPx: frameCellPx } : placement;
  const box = slot ?? shown;
  useCookieMotion({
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
        "group/cookie absolute touch-none outline-none",
        slot === null && "pointer-events-none",
        carried ? "z-20 cursor-grabbing" : "cursor-grab",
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
        className="pointer-events-none absolute origin-top-left"
        style={{ left: shown.x - box.x, top: shown.y - box.y }}
      >
        <span
          ref={turnRef}
          className={cn(
            "block transition-transform duration-(--duration-fast) motion-reduce:transition-none",
            // 押すと右へ傾いて浮き、離すと回ることを先に見せる。
            slot !== null &&
              tiltsOnHover &&
              "motion-safe:[@media(hover:hover)]:group-hover/cookie:rotate-4",
            slot !== null &&
              pressed &&
              "motion-safe:rotate-12 motion-safe:scale-110",
            turnHint?.type === "arrival" && "packing-cookie-arrival",
            turnHint?.type === "nudge" && "packing-cookie-nudge",
          )}
          style={
            turnHint?.type === "arrival"
              ? { animationDelay: `${turnHint.order * ARRIVAL_STAGGER_MS}ms` }
              : undefined
          }
        >
          {world === null ? (
            <PackingPuzzleCookie
              shape={shape}
              cellPx={shown.cellPx}
              icing={icing}
              lifted={carried}
              pressableByShape={slot === null}
            />
          ) : (
            <Suspense fallback={null}>
              <world.Piece
                shape={shape}
                cellPx={shown.cellPx}
                variant={trayIndex}
                rotation={turnCount}
                lifted={carried}
                placed={position !== null && !carried}
                cleared={cleared}
                pressableByShape={slot === null}
              />
            </Suspense>
          )}
        </span>
      </span>
    </button>
  );
}
