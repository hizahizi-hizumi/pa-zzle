import { useEffectEvent, useLayoutEffect, useRef } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/rooms";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";
import { animateErasing } from "@/games/shikaku/ui/board/ShikakuBoard/room-motion";
import { ShikakuRoom } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuRoom";
import { prefersReducedMotion, waitForAnimations } from "@/lib/motion";

type ShikakuErasingProps = {
  board: ShikakuBoard;
  room: ShikakuDrawnRectangle & { roomKind: number };
  onFinished: () => void;
};

/** 消えた部屋が端から消されて、下の方眼が見えるまで。 */
export function ShikakuErasing({
  board,
  room,
  onFinished,
}: ShikakuErasingProps) {
  const roomRef = useRef<SVGSVGElement>(null);
  const finish = useEffectEvent(onFinished);

  useLayoutEffect(() => {
    const animation = prefersReducedMotion()
      ? undefined
      : animateErasing(roomRef.current, room);
    if (animation === undefined) {
      finish();
      return;
    }
    return waitForAnimations([animation], () => finish());
  }, [room]);

  return (
    <span
      aria-hidden="true"
      data-erasing=""
      className="pointer-events-none absolute"
      style={getRectangleBoxStyle(board, room)}
    >
      <ShikakuRoom ref={roomRef} board={board} room={room} />
    </span>
  );
}
