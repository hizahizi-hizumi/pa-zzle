import { type CSSProperties, useRef } from "react";

import type { TangramOperation } from "@/games/tangram/play/operation";
import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  type BoardPoint,
  createPieceFacePath,
  getPieceBounds,
  type TraySlot,
} from "@/games/tangram/ui/board/board-geometry";
import { CLEAR_LIGHT_DURATION_MS } from "@/games/tangram/ui/board/clear/clear-timing";
import { getPieceAccessibleName } from "@/games/tangram/ui/board/piece-accessible-name";
import { usePieceMotion } from "@/games/tangram/ui/board/TangramBoard/use-piece-motion";
import { TangramPieceFace } from "@/games/tangram/ui/board/TangramPieceFace";
import { PIECE_INDEX_ATTRIBUTE } from "@/games/tangram/ui/board/use-tangram-keyboard";
import { cn } from "@/lib/utils";

type TangramPieceButtonProps = {
  pieceIndex: number;
  layout: BoardLayout;
  shape: TangramPolygon;
  /** ピースの中心を見せる所。 */
  center: BoardPoint;
  /** 影の上の置いた所を見分ける文字列。手元にあれば空。 */
  positionKey: string;
  /** 手元にあって運んでいない間だけ渡す。 */
  slot: TraySlot | null;
  carried: boolean;
  pressed: boolean;
  /** クリアしてから、このピースが光るまでの時間。光らせなければ `null`。 */
  lightDelayMs: number | null;
  operation: TangramOperation | null;
  disabled: boolean;
  onPress: (pieceIndex: number) => void;
};

export function TangramPieceButton({
  pieceIndex,
  layout,
  shape,
  center,
  positionKey,
  slot,
  carried,
  pressed,
  lightDelayMs,
  operation,
  disabled,
  onPress,
}: TangramPieceButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const moveRef = useRef<HTMLSpanElement>(null);
  const turnRef = useRef<HTMLSpanElement>(null);
  const box = slot
    ? { x: slot.x, y: slot.y, width: slot.size, height: slot.size }
    : getPieceBounds(layout, shape, center);
  usePieceMotion({
    buttonRef,
    moveRef,
    turnRef,
    center,
    positionKey,
    carried,
    operation: operation?.pieceIndex === pieceIndex ? operation : null,
  });

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={getPieceAccessibleName(pieceIndex, positionKey !== "")}
      disabled={disabled}
      data-carried={carried ? "" : undefined}
      {...{ [PIECE_INDEX_ATTRIBUTE]: pieceIndex }}
      className={cn(
        "group/piece absolute outline-none",
        slot === null && "pointer-events-none",
        // 詰まった隣のピースに、フォーカスの輪郭を隠させない。
        carried ? "z-20 cursor-grabbing" : "cursor-grab focus-visible:z-10",
      )}
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
      // 指とマウスの操作は盤面が受ける。ここでは、ポインターを使わない click（読み上げの操作など）だけを受ける。
      onClick={(event) => {
        if (event.detail === 0) {
          onPress(pieceIndex);
        }
      }}
    >
      <span
        ref={moveRef}
        className={cn(
          "pointer-events-none absolute",
          lightDelayMs !== null && "tangram-piece-lighting",
        )}
        style={
          {
            left: center.x - box.x,
            top: center.y - box.y,
            "--tangram-light-delay": `${lightDelayMs ?? 0}ms`,
            "--tangram-light-duration": `${CLEAR_LIGHT_DURATION_MS}ms`,
          } as CSSProperties
        }
      >
        <span
          ref={turnRef}
          className={cn(
            "block origin-top-left transition-transform duration-(--duration-fast) motion-reduce:transition-none",
            slot !== null && pressed && "motion-safe:scale-106",
          )}
        >
          <TangramPieceFace
            path={createPieceFacePath(layout, shape)}
            lifted={carried}
            grabbableByShape={slot === null}
          />
        </span>
      </span>
    </button>
  );
}
