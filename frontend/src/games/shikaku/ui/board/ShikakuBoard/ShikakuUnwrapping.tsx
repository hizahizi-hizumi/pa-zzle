import { useEffectEvent, useLayoutEffect, useRef } from "react";

import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuWrap } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuWrap";
import { animateUnwrapping } from "@/games/shikaku/ui/board/ShikakuBoard/wrap-motion";
import { prefersReducedMotion, waitForAnimations } from "@/lib/motion";

type ShikakuUnwrappingProps = {
  board: ShikakuBoard;
  rectangle: ShikakuDrawnRectangle & { wrapIndex: number };
  onFinished: () => void;
};

/** 消えた四角の包みがほどけて、下の板が見えるまで。 */
export function ShikakuUnwrapping({
  board,
  rectangle,
  onFinished,
}: ShikakuUnwrappingProps) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const finish = useEffectEvent(onFinished);

  useLayoutEffect(() => {
    const animation = prefersReducedMotion()
      ? undefined
      : animateUnwrapping(wrapRef.current, rectangle);
    if (animation === undefined) {
      finish();
      return;
    }
    return waitForAnimations([animation], () => finish());
  }, [rectangle]);

  return (
    <span
      aria-hidden="true"
      data-unwrapping=""
      className="pointer-events-none absolute"
      style={getRectangleBoxStyle(board, rectangle)}
    >
      <ShikakuWrap ref={wrapRef} board={board} rectangle={rectangle} />
    </span>
  );
}
