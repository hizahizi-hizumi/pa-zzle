import { type RefObject, useLayoutEffect, useRef } from "react";

import type { BoardPoint } from "@/games/loop-puzzle/ui/board/board-geometry";
import {
  createFenceBoardPath,
  type FenceLayer,
  type FenceSize,
} from "@/games/loop-puzzle/ui/board/fence-geometry";
import { FenceBoardShape } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/FenceBoardShape";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type FencePostFigureProps = {
  point: BoardPoint;
  size: FenceSize;
  layer: Exclude<FenceLayer, "seam">;
  /** 盤面を開いたときから柵の付いている杭は、打ち込む動きを見せない。 */
  boardOpenedRef: RefObject<boolean>;
  loopOrder: number | undefined;
};

const POST_DRIVE_MS = 160;
const postDriveKeyframes: Keyframe[] = [
  { transform: "translateY(-0.12px)" },
  { transform: "translateY(0.025px)", offset: 0.7 },
  { transform: "translateY(0)" },
];

export function FencePostFigure({
  point,
  size: { width, foot, postHeight, outlineWidth },
  layer,
  boardOpenedRef,
  loopOrder,
}: FencePostFigureProps) {
  const pillarRef = useRef<SVGGElement>(null);

  useLayoutEffect(() => {
    if (!boardOpenedRef.current || prefersReducedMotion()) {
      return;
    }
    const animation = pillarRef.current?.animate?.(postDriveKeyframes, {
      duration: POST_DRIVE_MS,
      easing: MOTION_EASING.enter,
    });
    return () => animation?.cancel();
  }, [boardOpenedRef]);

  return (
    <g transform={`translate(${point.x} ${point.y + foot})`}>
      {/* 動きの transform が、置く位置の transform を上書きしないよう分ける。 */}
      <g {...{ [loopClearParts.loopOrder]: loopOrder }}>
        <g ref={pillarRef}>
          <FenceBoardShape
            path={createFenceBoardPath(
              width,
              postHeight,
              layer === "outline" ? outlineWidth : 0,
            )}
            layer={layer}
          />
        </g>
      </g>
    </g>
  );
}
