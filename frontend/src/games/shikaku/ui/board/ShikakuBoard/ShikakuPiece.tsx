import { useLayoutEffect, useRef } from "react";

import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import {
  CELL_UNIT,
  getRectangleBoxStyle,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import {
  CUT_WIDTH,
  getCutPath,
} from "@/games/shikaku/ui/board/ShikakuBoard/cut";
import { ShikakuBlocks } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuBlocks";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";
import { ShikakuWrap } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuWrap";
import {
  animateCut,
  animateWrapping,
} from "@/games/shikaku/ui/board/ShikakuBoard/wrap-motion";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ShikakuPieceProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle;
  /** 描き始めに、切れて包まれる動きを見せる。 */
  entering: boolean;
  /** 指を離すと消えることを、薄くして知らせる。 */
  faded: boolean;
  clearStep: number | null;
};

export function ShikakuPiece({
  board,
  rectangle,
  entering,
  faded,
  clearStep,
}: ShikakuPieceProps) {
  const pieceRef = useRef<HTMLSpanElement>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const { wrapIndex } = rectangle;

  const enteringRef = useRef(entering);
  useLayoutEffect(() => {
    if (!enteringRef.current || prefersReducedMotion()) {
      return;
    }
    enteringRef.current = false;
    animateCut(pieceRef.current);
    animateWrapping(wrapRef.current, rectangle);
  }, [rectangle]);

  return (
    <span
      ref={pieceRef}
      aria-hidden="true"
      data-piece={wrapIndex === null ? "violated" : "wrapped"}
      data-faded={faded || undefined}
      data-clear-part="piece"
      data-clear-step={clearStep ?? undefined}
      className="pointer-events-none absolute"
      style={getRectangleBoxStyle(board, rectangle)}
    >
      <svg
        aria-hidden="true"
        className={cn("block size-full", faded && "opacity-30")}
        viewBox={getRectangleViewBox(rectangle)}
        preserveAspectRatio="none"
      >
        {wrapIndex === null && (
          <>
            {/* 中の溝を赤くして、隣の赤い四角とは濃い切り口だけで分かれて見えるようにする。 */}
            <rect
              className="fill-(--chocolate-violated-groove)"
              x={rectangle.left * CELL_UNIT}
              y={rectangle.top * CELL_UNIT}
              width={rectangle.width * CELL_UNIT}
              height={rectangle.height * CELL_UNIT}
            />
            <ShikakuBlocks
              cells={listShikakuRectangleCellIndices(board, rectangle).map(
                (cellIndex) => getShikakuCellPosition(board, cellIndex),
              )}
              tone="violated"
            />
            <ShikakuClues board={board} area={rectangle} ground="violated" />
          </>
        )}
        <path
          className="fill-(--chocolate-tray)"
          fillRule="evenodd"
          d={getCutPath(rectangle)}
        />
      </svg>
      {wrapIndex !== null && (
        <ShikakuWrap
          ref={wrapRef}
          board={board}
          rectangle={{ ...rectangle, wrapIndex }}
          faded={faded}
        />
      )}
      <svg
        aria-hidden="true"
        data-clear-part="glint"
        data-clear-step={clearStep ?? undefined}
        className="absolute inset-0 block size-full opacity-0"
        viewBox={getRectangleViewBox(rectangle)}
        preserveAspectRatio="none"
      >
        <rect
          className="fill-white"
          x={rectangle.left * CELL_UNIT + CUT_WIDTH}
          y={rectangle.top * CELL_UNIT + CUT_WIDTH}
          width={rectangle.width * CELL_UNIT - CUT_WIDTH * 2}
          height={rectangle.height * CELL_UNIT - CUT_WIDTH * 2}
        />
      </svg>
    </span>
  );
}
