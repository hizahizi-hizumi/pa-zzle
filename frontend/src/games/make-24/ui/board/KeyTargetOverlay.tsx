import type { ReactNode } from "react";

import {
  getMake24IngotRect,
  getMake24OperatorRect,
  getMake24RectStyle,
} from "@/games/make-24/ui/board/board-geometry";
import type { Make24KeyTarget } from "@/games/make-24/ui/board/keyboard-input";

type KeyTargetOverlayProps = {
  target: Make24KeyTarget;
  /** 盤面にある、札の置き場所の数。 */
  cardCount: number;
  children: ReactNode;
};

/** 盤面と同じ大きさの箱の中で、札か記号の上に、チュートリアルと遊び方の印を重ねる。押しは盤面へ通す。 */
export function KeyTargetOverlay({
  target: { kind, index },
  cardCount,
  children,
}: KeyTargetOverlayProps) {
  const rect =
    kind === "card"
      ? getMake24IngotRect(index)
      : getMake24OperatorRect(index, cardCount);
  return (
    <div className="pointer-events-none absolute inset-0 [container-type:inline-size]">
      <div
        data-overlaid-target={`${kind}-${index}`}
        className="absolute rounded-[1.6cqw]"
        style={getMake24RectStyle(rect)}
      >
        {children}
      </div>
    </div>
  );
}
