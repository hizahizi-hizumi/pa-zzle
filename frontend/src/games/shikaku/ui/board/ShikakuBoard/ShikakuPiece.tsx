import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuRectangleFace } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuRectangleFace";
import { cn } from "@/lib/utils";

type ShikakuPieceProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle;
  /** 指を離すと消えることを、薄くして知らせる。 */
  faded: boolean;
};

export function ShikakuPiece({ board, rectangle, faded }: ShikakuPieceProps) {
  return (
    <span
      aria-hidden="true"
      data-piece={rectangle.isFitting ? "fitting" : "violating"}
      data-faded={faded || undefined}
      className={cn("pointer-events-none absolute", faded && "opacity-30")}
      style={getRectangleBoxStyle(board, rectangle)}
    >
      <ShikakuRectangleFace board={board} rectangle={rectangle} faded={faded} />
    </span>
  );
}
