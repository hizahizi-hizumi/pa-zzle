import { useRef } from "react";

import { isCompleteWaterSortBottle } from "@/games/water-sort/puzzle/state";
import {
  getOverlayStyle,
  POUR_LAYER_ORDER,
  type PourClocks,
} from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import { IncomingLiquid } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination/IncomingLiquid";
import { PourImpact } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination/PourImpact";
import { PourStream } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination/PourStream";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import type { PourTiming } from "@/games/water-sort/ui/board/pour/pour-timing";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";
import { TestTube } from "@/games/water-sort/ui/board/test-tube/TestTube";
import { getTubeGeometryOf } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type PourDestinationProps = {
  /** 同じ注ぎ先への注ぎ。成り立った順。 */
  animations: readonly PourAnimation[];
  clocks: PourClocks;
};

/** 上の段でも、見出しの文字にかからない高さから下ろす。 */
const STOPPER_START_LIFT_PERCENT = 7;
const STOPPER_PRESS_LIFT_PERCENT = 3;
const STOPPER_PRESS_MS = 25;
const STOPPER_RELEASE_MS = 70;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeInOut(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function getStopperStyle(timing: PourTiming, elapsedMs: number) {
  const { stopperStartMs, stopperSeatedMs } = timing;
  const pressStartMs = stopperSeatedMs - STOPPER_PRESS_MS;
  if (elapsedMs < stopperStartMs) {
    return {
      transform: `translateY(${-STOPPER_START_LIFT_PERCENT}%) rotate(-6deg)`,
      opacity: 0,
      seatedRatio: 0,
    };
  }
  if (elapsedMs < pressStartMs) {
    const p = easeInOut(
      (elapsedMs - stopperStartMs) / (pressStartMs - stopperStartMs),
    );
    return {
      transform: `translateY(${-STOPPER_START_LIFT_PERCENT + (STOPPER_START_LIFT_PERCENT - STOPPER_PRESS_LIFT_PERCENT) * p}%) rotate(${-6 + 4 * p}deg)`,
      opacity: Math.min(1, p * 2.5),
      seatedRatio: 0,
    };
  }
  if (elapsedMs < stopperSeatedMs) {
    const p = clamp01((elapsedMs - pressStartMs) / STOPPER_PRESS_MS) ** 2;
    return {
      transform: `translateY(${-STOPPER_PRESS_LIFT_PERCENT + (STOPPER_PRESS_LIFT_PERCENT + 0.6) * p}%) rotate(${-2 + 2 * p}deg) scale(${1 + 0.06 * p}, ${1 - 0.1 * p})`,
      opacity: 1,
      seatedRatio: p,
    };
  }
  const p =
    1 - (1 - clamp01((elapsedMs - stopperSeatedMs) / STOPPER_RELEASE_MS)) ** 2;
  return {
    transform: `translateY(${0.6 * (1 - p)}%) scale(${1.06 - 0.06 * p}, ${0.9 + 0.1 * p})`,
    opacity: 1,
    seatedRatio: 1,
  };
}

export function PourDestination({ animations, clocks }: PourDestinationProps) {
  const tubeRef = useRef<HTMLSpanElement>(null);
  const stopperRef = useRef<SVGSVGElement>(null);
  const first = animations[0];
  const last = animations[animations.length - 1];
  const sealing = last && isCompleteWaterSortBottle(last.destination.after);

  useAnimationFrame(function drawStopper() {
    const stopper = stopperRef.current;
    if (!stopper || !last || !sealing) {
      return;
    }
    const style = getStopperStyle(last.timing, clocks.getElapsedMs(last.id));
    stopper.style.transform = style.transform;
    stopper.style.opacity = String(style.opacity);
    // 栓をした試験管は押せる物の縁を持たないので、栓が口にはまる間に縁を消す。
    tubeRef.current?.style.setProperty(
      "--glass-edge-opacity",
      String(1 - style.seatedRatio),
    );
  });

  if (!first) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed"
      style={getOverlayStyle(
        first.destination.rect,
        POUR_LAYER_ORDER.destination,
      )}
    >
      <TestTube
        ref={tubeRef}
        contents={first.destination.before}
        geometry={getTubeGeometryOf(first.destination.rect)}
        behindRackRail
        stopper={sealing ? "inserting" : "none"}
        stopperRef={stopperRef}
        sealTiming={
          sealing
            ? {
                filledMs: last.timing.landEndMs,
                stopperStartMs: last.timing.stopperStartMs,
              }
            : undefined
        }
        liquidOverlay={
          <>
            <IncomingLiquid animations={animations} clocks={clocks} />
            {animations.map((animation) => (
              <PourImpact
                key={animation.id}
                animation={animation}
                animations={animations}
                clocks={clocks}
              />
            ))}
          </>
        }
      />
      {/* 口から注ぎ先まで流れが切れて見えないよう、手前の横木より前に描く。 */}
      {animations.map((animation) => (
        <PourStream
          key={animation.id}
          animation={animation}
          animations={animations}
          clocks={clocks}
        />
      ))}
    </div>
  );
}
