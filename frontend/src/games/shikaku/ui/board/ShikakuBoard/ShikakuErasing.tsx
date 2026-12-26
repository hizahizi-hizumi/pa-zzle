import { useEffectEvent, useLayoutEffect, useRef } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import {
  isShikakuRoom,
  type ShikakuDrawnRectangle,
} from "@/games/shikaku/puzzle/rooms";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";
import type { RoomLayout } from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";
import { animateErasing } from "@/games/shikaku/ui/board/ShikakuBoard/room-motion";
import { ShikakuRoom } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuRoom";
import { ShikakuViolation } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuViolation";
import { prefersReducedMotion, waitForAnimations } from "@/lib/motion";

type ShikakuErasingProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle;
  /** 決まりに反した四角では省く。 */
  layout?: RoomLayout;
  onFinished: () => void;
};

/** 消えた四角が端から消されて、下の紙が見えるまで。 */
export function ShikakuErasing({
  board,
  rectangle,
  layout,
  onFinished,
}: ShikakuErasingProps) {
  const drawingRef = useRef<SVGSVGElement>(null);
  const finish = useEffectEvent(onFinished);

  useLayoutEffect(() => {
    const animation = prefersReducedMotion()
      ? undefined
      : animateErasing(drawingRef.current, rectangle);
    if (animation === undefined) {
      finish();
      return;
    }
    return waitForAnimations([animation], () => finish());
  }, [rectangle]);

  return (
    <span
      aria-hidden="true"
      data-erasing=""
      className="pointer-events-none absolute"
      style={getRectangleBoxStyle(board, rectangle)}
    >
      {isShikakuRoom(rectangle) && layout ? (
        <ShikakuRoom
          ref={drawingRef}
          board={board}
          room={rectangle}
          layout={layout}
        />
      ) : (
        <ShikakuViolation
          ref={drawingRef}
          board={board}
          rectangle={rectangle}
        />
      )}
    </span>
  );
}
