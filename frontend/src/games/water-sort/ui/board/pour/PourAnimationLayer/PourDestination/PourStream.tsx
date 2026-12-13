import { useRef } from "react";
import { getDestinationFill } from "@/games/water-sort/ui/board/pour/destination-fill";
import {
  getMaxStreamWidthPx,
  getStreamWidthPx,
  type PourClocks,
} from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import {
  getLiquidBox,
  getStreamX,
} from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination/stream-geometry";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { POUR_FALL_MS } from "@/games/water-sort/ui/board/pour/pour-timing";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import { getReagentColor } from "@/games/water-sort/ui/board/test-tube/reagent";

type PourStreamProps = {
  animation: PourAnimation;
  /** 同じ注ぎ先への注ぎ。流れは、それらが積んだ今の液面まで落ちる。 */
  animations: readonly PourAnimation[];
  clocks: PourClocks;
};

/** 落ちながら速まって細る流れの、液面での太さ（口での太さに対する割合）。 */
const STREAM_LANDING_WIDTH_RATIO = 0.7;
const STREAM_SWAY_PX = 0.25;
const STREAM_SWAY_MS_PER_RADIAN = 47;

function getFallenRatio(sinceMs: number): number {
  return Math.min(1, Math.max(0, sinceMs / POUR_FALL_MS)) ** 2;
}

export function PourStream({ animation, animations, clocks }: PourStreamProps) {
  const streamRef = useRef<HTMLSpanElement>(null);
  const { timing, path, destination } = animation;
  const maxWidth = getMaxStreamWidthPx(animation);
  const top = path.lip.y;
  const box = getLiquidBox(destination.rect);
  const height = box.bottom - top;

  useAnimationFrame(function drawPourStream() {
    const element = streamRef.current;
    const fill = getDestinationFill(animations, clocks.getElapsedMs);
    if (!element || !fill) {
      return;
    }
    const elapsedMs = clocks.getElapsedMs(animation.id);
    const surface = box.bottom - fill.surfaceSlots * box.slotHeight - top;
    const head = surface * getFallenRatio(elapsedMs - timing.touchMs);
    const tail = surface * getFallenRatio(elapsedMs - timing.flowEndMs);
    if (head <= tail) {
      element.style.visibility = "hidden";
      return;
    }
    const width = getStreamWidthPx(animation, elapsedMs);
    const landingWidth = width * STREAM_LANDING_WIDTH_RATIO;
    const sway =
      Math.sin(elapsedMs / STREAM_SWAY_MS_PER_RADIAN) * STREAM_SWAY_PX;
    const center = maxWidth / 2;
    element.style.visibility = "visible";
    element.style.clipPath = `polygon(${center - width / 2}px ${tail}px, ${center + width / 2}px ${tail}px, ${center + sway + landingWidth / 2}px ${head}px, ${center + sway - landingWidth / 2}px ${head}px)`;
  });

  return (
    <span
      ref={streamRef}
      aria-hidden="true"
      // 注ぎ先のガラスの奥に描くが、液を収める箱の切り抜きの外（口から上）にも落ちるので、切り抜きから出す。
      // 注ぎ先は transform を持たないので、fixed の基準は注ぎ先の重なりと同じになる。
      className="invisible fixed"
      style={{
        left: `${getStreamX(animation) - maxWidth / 2}px`,
        top: `${top}px`,
        width: `${maxWidth}px`,
        height: `${Math.max(0, height)}px`,
        backgroundColor: getReagentColor(animation.colorIndex),
      }}
    />
  );
}
