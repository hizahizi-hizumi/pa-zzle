import { useLayoutEffect, useRef } from "react";

import type { IceFloorMazeLastSlide } from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import {
  getIceFloorMazeCellPosition,
  type IceFloorMazeBoard,
} from "@/games/ice-floor-maze/puzzle/board";
import { iceFloorMazeDirectionVectors } from "@/games/ice-floor-maze/ui/board/board-geometry";
import { IceFloorMazeCellFace } from "@/games/ice-floor-maze/ui/board/IceFloorMazeCellFace";
import {
  getIceFloorMazeSlideDurationMs,
  ICE_FLOOR_MAZE_SLIDE_EASING,
} from "@/games/ice-floor-maze/ui/board/slide-timing";
import { prefersReducedMotion } from "@/lib/motion";

type IceFloorMazeCellChangesProps = {
  board: IceFloorMazeBoard;
  slide: IceFloorMazeLastSlide;
};

/**
 * 直前の滑りで崩れたもろい岩・割れた薄い氷・押し出した雪の、変わる前の姿を盤面の上に重ね、駒が止まったときに消す。
 * 下の地形には変わった後の姿（氷・水面・雪山）が描いてある。
 */
export function IceFloorMazeCellChanges({
  board,
  slide,
}: IceFloorMazeCellChangesProps) {
  const layerRef = useRef<SVGGElement>(null);
  const { crumbledRock, crackedIce, pushedSnow } = slide;

  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (!layer || prefersReducedMotion()) {
      return;
    }

    const animations = animateCellChanges(layer, slide);
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [slide]);

  return (
    <g ref={layerRef}>
      {crumbledRock === null ? null : (
        <g
          data-crumbling-rock={crumbledRock}
          opacity={0}
          transform={formatCellTransform(board, crumbledRock)}
        >
          <IceFloorMazeCellFace kind="brittle-rock" />
        </g>
      )}
      {crackedIce.map((cellIndex) => (
        <g
          key={cellIndex}
          data-cracking-ice={cellIndex}
          opacity={0}
          transform={formatCellTransform(board, cellIndex)}
        >
          <IceFloorMazeCellFace kind="thin-ice" cellIndex={cellIndex} />
        </g>
      ))}
      {pushedSnow ? (
        <g
          data-pushed-snow={pushedSnow.from}
          opacity={0}
          transform={formatCellTransform(board, pushedSnow.from)}
        >
          <g data-snow-body="">
            <IceFloorMazeCellFace kind="snow" />
          </g>
        </g>
      ) : null}
    </g>
  );
}

function formatCellTransform(
  board: IceFloorMazeBoard,
  cellIndex: number,
): string {
  const { x, y } = getIceFloorMazeCellPosition(board, cellIndex);
  return `translate(${x} ${y})`;
}

function animateCellChanges(
  layer: SVGGElement,
  slide: IceFloorMazeLastSlide,
): Animation[] {
  const stopMs = getIceFloorMazeSlideDurationMs(slide.path.length);
  const push = iceFloorMazeDirectionVectors[slide.direction];
  return [
    ...Array.from(
      layer.querySelectorAll(
        "[data-crumbling-rock], [data-cracking-ice], [data-pushed-snow]",
      ),
      (element) => showFor(element, stopMs),
    ),
    // 駒と同じ動きの最後の1マスだけで押し、駒の前から離さない。
    layer.querySelector("[data-snow-body]")?.animate?.(
      [
        { transform: "translate(0px, 0px)" },
        {
          transform: "translate(0px, 0px)",
          offset: 1 - 1 / slide.path.length,
        },
        { transform: `translate(${push.x}px, ${push.y}px)` },
      ],
      {
        duration: stopMs,
        easing: ICE_FLOOR_MAZE_SLIDE_EASING,
        fill: "forwards",
      },
    ),
  ].filter((animation) => animation !== undefined);
}

/** ふだんは見せない重ねた姿を、`durationMs` の間だけ見せる。 */
function showFor(element: Element, durationMs: number): Animation | undefined {
  return element.animate?.([{ opacity: 1 }, { opacity: 1 }], durationMs);
}
