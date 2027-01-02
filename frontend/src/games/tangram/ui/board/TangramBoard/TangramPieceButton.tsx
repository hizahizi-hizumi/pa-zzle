import { type CSSProperties, useRef } from "react";

import type { TangramOperation } from "@/games/tangram/play/operation";
import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import {
  type BoardLayout,
  type BoardPoint,
  createPieceFacePath,
  getPieceBounds,
  getPlacedTouchMarginPx,
  type TraySlot,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";
import {
  CLEAR_LIGHT_DURATION_MS,
  getClearLightStartMs,
} from "@/games/tangram/ui/board/clear/clear-timing";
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
  /** 解き終えたときに光る順番。光らせなければ `null`。 */
  lightOrder: number | null;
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
  lightOrder,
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
  // 運んでいる間は、画素へそろえると動きがかくつくので、そのままの位置に置く。
  const align = carried ? (value: number) => value : Math.round;
  const [left, top] = [align(box.x), align(box.y)];
  const anchor = { x: align(center.x), y: align(center.y) };
  const ownOperation = operation?.pieceIndex === pieceIndex ? operation : null;
  usePieceMotion({
    buttonRef,
    moveRef,
    turnRef,
    center,
    positionKey,
    carried,
    operation: ownOperation,
    rejectedCenter:
      ownOperation?.type === "rejected"
        ? toBoardPoint(layout, ownOperation.center)
        : null,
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
        // 影の上では、四角の空いた所では受けず、つかめる所（`TangramPieceFace`）でだけ受ける。
        slot === null && "pointer-events-none",
        // 詰まった隣のピースに、フォーカスの輪郭を隠させない。
        carried ? "z-20 cursor-grabbing" : "cursor-grab focus-visible:z-10",
      )}
      style={{ left, top, width: box.width, height: box.height }}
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
          "absolute",
          lightOrder !== null && "tangram-piece-lighting",
        )}
        style={
          {
            left: anchor.x - left,
            top: anchor.y - top,
            "--tangram-light-delay": `${getClearLightStartMs(lightOrder ?? 0)}ms`,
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
            offsetX={center.x - anchor.x}
            offsetY={center.y - anchor.y}
            lifted={carried}
            touchMarginPx={
              positionKey === "" ? 0 : getPlacedTouchMarginPx(pieceIndex)
            }
          />
        </span>
      </span>
    </button>
  );
}
