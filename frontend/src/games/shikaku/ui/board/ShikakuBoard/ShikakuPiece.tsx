import { useLayoutEffect, useRef } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import {
  isShikakuRoom,
  type ShikakuDrawnRectangle,
} from "@/games/shikaku/puzzle/rooms";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";
import {
  animateBuilding,
  animateHatching,
} from "@/games/shikaku/ui/board/ShikakuBoard/room-motion";
import { ShikakuRoom } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuRoom";
import { ShikakuViolation } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuViolation";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ShikakuPieceProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle;
  /** 描き始めに、部屋ができる動きを見せる。 */
  entering: boolean;
  /** 指を離すと消えることを、薄くして知らせる。 */
  faded: boolean;
  /** 完成した家の、明かりのついた姿で描く。 */
  lit: boolean;
  clearStep: number | null;
};

export function ShikakuPiece({
  board,
  rectangle,
  entering,
  faded,
  lit,
  clearStep,
}: ShikakuPieceProps) {
  const drawingRef = useRef<SVGSVGElement>(null);

  const enteringRef = useRef(entering);
  useLayoutEffect(() => {
    if (!enteringRef.current || prefersReducedMotion()) {
      return;
    }
    enteringRef.current = false;
    if (isShikakuRoom(rectangle)) {
      animateBuilding(drawingRef.current);
    } else {
      animateHatching(drawingRef.current, rectangle);
    }
  }, [rectangle]);

  return (
    <span
      aria-hidden="true"
      data-piece={isShikakuRoom(rectangle) ? "room" : "violated"}
      data-faded={faded || undefined}
      className={cn("pointer-events-none absolute", faded && "opacity-30")}
      style={getRectangleBoxStyle(board, rectangle)}
    >
      {isShikakuRoom(rectangle) ? (
        <ShikakuRoom
          ref={drawingRef}
          board={board}
          room={rectangle}
          faded={faded}
          lit={lit}
          clearStep={clearStep}
        />
      ) : (
        <ShikakuViolation
          ref={drawingRef}
          board={board}
          rectangle={rectangle}
        />
      )}
      {lit && (
        <>
          <span
            data-clear-part="dusk"
            data-clear-step={clearStep ?? undefined}
            className="absolute inset-0 bg-(--floor-plan-dusk) opacity-0"
          />
          <span
            data-clear-part="glow"
            data-clear-step={clearStep ?? undefined}
            className="absolute inset-0 bg-(--floor-plan-light) opacity-0"
          />
        </>
      )}
    </span>
  );
}
