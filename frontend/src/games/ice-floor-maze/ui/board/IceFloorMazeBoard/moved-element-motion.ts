import type { IceFloorMazeLastSlide } from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import {
  getIceFloorMazeCellCenter,
  iceFloorMazeDirectionVectors,
} from "@/games/ice-floor-maze/ui/board/board-geometry";
import {
  getIceFloorMazeBlockContactMs,
  getIceFloorMazeSlideDurationMs,
  getIceFloorMazeSnowPushDelayMs,
} from "@/games/ice-floor-maze/ui/board/slide-timing";
import { MOTION_EASING } from "@/lib/motion";

const MOUND_RISE_DELAY_MS = 90;
const MOUND_RISE_DURATION_MS = 240;

/** 重い塊が止まったと読めるよう、駒より浅い変形にする。 */
const BLOCK_STOP_DURATION_MS = 180;
const BLOCK_SLIDE_EASING = "linear";
const BLOCK_STOP_SQUASH = 0.9;
const BLOCK_STOP_STRETCH = 1.06;

/**
 * 直前の滑りで動いた要素の、地形に描いた変わった後の姿を動かす。どれも滑りに合わせて遅らせ、それまでは前の姿を見せる。
 * 動きを止めると、地形に描いた変わった後の姿（岩のかけら・雪山・止まったマスの塊）がそのまま見える。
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
  const animations: (Animation | undefined)[] = [];

  if (crumbledRock !== null) {
    // 崩れる前の岩の割れ目から、下のかけらを覗かせない。
    animations.push(
      svg
        .querySelector(
          `[data-rubble-cell="${crumbledRock}"] > [data-cell-body]`,
        )
        ?.animate?.([{ opacity: 0 }, { opacity: 0 }], {
          duration: getIceFloorMazeSlideDurationMs(slide.path.length),
        }),
    );
  }

  if (pushedSnow) {
    animations.push(
      svg
        .querySelector(
          `[data-snow-mound-cell="${pushedSnow.to}"] > [data-cell-body]`,
        )
        ?.animate?.(
          [
            { transform: "scale(0.7, 0.2)", opacity: 0 },
            { transform: "scale(1.05, 1.08)", opacity: 1, offset: 0.65 },
            { transform: "scale(1, 1)", opacity: 1 },
          ],
          {
            duration: MOUND_RISE_DURATION_MS,
            delay: getIceFloorMazeSnowPushDelayMs(slide) + MOUND_RISE_DELAY_MS,
            easing: MOTION_EASING.enter,
            fill: "backwards",
          },
        ),
    );
  }

  if (movedBlock) {
    const block = svg.querySelector(
      `[data-sliding-block-cell="${movedBlock.to}"]`,
    );
    const from = getIceFloorMazeCellCenter(board, movedBlock.from);
    const to = getIceFloorMazeCellCenter(board, movedBlock.to);
    const contactMs = getIceFloorMazeBlockContactMs(slide, movedBlock.from);
    const stopMs = getIceFloorMazeSlideDurationMs(slide.path.length);
    const vector = iceFloorMazeDirectionVectors[slide.direction];
    const squashX = vector.x === 0 ? BLOCK_STOP_STRETCH : BLOCK_STOP_SQUASH;
    const squashY = vector.y === 0 ? BLOCK_STOP_STRETCH : BLOCK_STOP_SQUASH;
    animations.push(
      block
        ?.querySelector("[data-block-shift]")
        ?.animate?.(
          [
            { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` },
            { transform: "translate(0px, 0px)" },
          ],
          {
            duration: stopMs - contactMs,
            delay: contactMs,
            easing: BLOCK_SLIDE_EASING,
            fill: "backwards",
          },
        ),
      block
        ?.querySelector("[data-cell-body]")
        ?.animate?.(
          [
            { transform: "scale(1, 1)" },
            { transform: `scale(${squashX}, ${squashY})`, offset: 0.4 },
            { transform: "scale(1, 1)" },
          ],
          {
            duration: BLOCK_STOP_DURATION_MS,
            delay: stopMs,
            easing: MOTION_EASING.standard,
          },
        ),
    );
  }

  return animations.filter((animation) => animation !== undefined);
}
