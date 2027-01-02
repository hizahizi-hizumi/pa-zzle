import { useLayoutEffect, useRef } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";
import { animateDrawing } from "@/games/shikaku/ui/board/ShikakuBoard/rectangle-motion";
import { ShikakuRectangleFace } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuRectangleFace";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ShikakuPieceProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle;
  /** 描き始めに、四角を引く動きを見せる。 */
  entering: boolean;
  /** 指を離すと消えることを、薄くして知らせる。 */
  faded: boolean;
  /** 完成したときに数字を消し始める時刻。完成していなければ `null`。 */
  clearDelayMs: number | null;
};

export function ShikakuPiece({
  board,
  rectangle,
  entering,
  faded,
  clearDelayMs,
}: ShikakuPieceProps) {
  const drawingRef = useRef<SVGSVGElement>(null);

  const enteringRef = useRef(entering);
  useLayoutEffect(() => {
    if (!enteringRef.current || prefersReducedMotion()) {
      return;
    }
    enteringRef.current = false;
    animateDrawing(drawingRef.current, rectangle);
  }, [rectangle]);

  return (
    <span
      aria-hidden="true"
      data-piece={rectangle.isFitting ? "fitting" : "violating"}
      data-faded={faded || undefined}
      className={cn("pointer-events-none absolute", faded && "opacity-30")}
      style={getRectangleBoxStyle(board, rectangle)}
    >
      <ShikakuRectangleFace
        ref={drawingRef}
        board={board}
        rectangle={rectangle}
        faded={faded}
        clearDelayMs={clearDelayMs}
      />
    </span>
  );
}
