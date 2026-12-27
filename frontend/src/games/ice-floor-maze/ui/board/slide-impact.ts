import type { IceFloorMazeLastSlide } from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";

export function doesIceFloorMazeSlideHitStopper(
  slide: IceFloorMazeLastSlide,
): boolean {
  return (
    !slide.stoppedOnFloor &&
    slide.pushedSnow === null &&
    slide.movedBlock === null &&
    !slide.isClearingMove
  );
}
