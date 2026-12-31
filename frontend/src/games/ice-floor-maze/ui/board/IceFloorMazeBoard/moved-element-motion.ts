import type { IceFloorMazeLastSlide } from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import { getIceFloorMazeCellCenter } from "@/games/ice-floor-maze/ui/board/board-geometry";
import {
  getIceFloorMazeSlideDurationMs,
  ICE_FLOOR_MAZE_SLIDE_EASING,
} from "@/games/ice-floor-maze/ui/board/slide-timing";

/**
 * 地形には、直前の滑りで変わった後の姿が描いてある。駒が止まるまで岩のかけらと雪山を隠し、押した塊を駒と一緒に滑らせる。
 * 動きを止めると、変わった後の姿がそのまま見える。
 */
export function animateIceFloorMazeMovedElements(
  svg: SVGSVGElement | null,
  slide: IceFloorMazeLastSlide,
  board: IceFloorMazeBoard,
): Animation[] {
  if (!svg) {
    return [];
  }
  const { crumbledRock, pushedSnow, movedBlock } = slide;
  const stopMs = getIceFloorMazeSlideDurationMs(slide.path.length);
  const animations: (Animation | undefined)[] = [];

  if (crumbledRock !== null) {
    // 崩れる前の岩の割れ目から、下のかけらを覗かせない。
    animations.push(
      hideUntil(
        svg.querySelector(`[data-rubble-cell="${crumbledRock}"]`),
        stopMs,
      ),
    );
  }

  if (pushedSnow) {
    animations.push(
      hideUntil(
        svg.querySelector(`[data-snow-mound-cell="${pushedSnow.to}"]`),
        stopMs,
      ),
    );
  }

  if (movedBlock) {
    const block = svg.querySelector(
      `[data-sliding-block-cell="${movedBlock.to}"]`,
    );
    const from = getIceFloorMazeCellCenter(board, movedBlock.from);
    const to = getIceFloorMazeCellCenter(board, movedBlock.to);
    const beforeContact = {
      transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`,
    };
    animations.push(
      block?.querySelector("[data-block-shift]")?.animate?.(
        // 駒と同じ動きのうち、駒が触れてからだけ動かし、駒の前から離さない。
        [
          beforeContact,
          {
            ...beforeContact,
            offset: slide.path.indexOf(movedBlock.from) / slide.path.length,
          },
          { transform: "translate(0px, 0px)" },
        ],
        { duration: stopMs, easing: ICE_FLOOR_MAZE_SLIDE_EASING },
      ),
    );
  }

  return animations.filter((animation) => animation !== undefined);
}

function hideUntil(
  element: Element | null,
  shownAtMs: number,
): Animation | undefined {
  return element?.animate?.([{ opacity: 0 }, { opacity: 0 }], {
    duration: shownAtMs,
  });
}
