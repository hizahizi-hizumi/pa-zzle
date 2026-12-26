import { useRef } from "react";
import { getDestinationFill } from "@/games/water-sort/ui/board/pour/destination-fill";
import type { PourClocks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import {
  getLiquidBox,
  getStreamX,
  getSurfaceHeight,
} from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination/stream-geometry";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import {
  getFlowRate,
  POUR_FALL_MS,
} from "@/games/water-sort/ui/board/pour/pour-timing";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";

type PourImpactProps = {
  animation: PourAnimation;
  /** すべて同じ注ぎ先への注ぎ。 */
  animations: readonly PourAnimation[];
  clocks: PourClocks;
};

const BUBBLE_IDS = [0, 1, 2, 3] as const;
const BUBBLE_LIFE_MS = 380;
const BUBBLE_SPAWN_GAP_MS = 95;
const BUBBLE_MIN_DEPTH_SLOTS = 0.3;
const RIPPLE_PULSE_RATIO = 0.18;
const RIPPLE_PULSE_MS_PER_RADIAN = 31;
const RIPPLE_FADE_MS = 90;
const SPREAD_MS = 200;
const MERGE_GLOW_MS = 420;

function getNoise(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function PourImpact({ animation, animations, clocks }: PourImpactProps) {
  const rippleRef = useRef<HTMLSpanElement>(null);
  const spreadRef = useRef<HTMLSpanElement>(null);
  const mergeGlowRef = useRef<HTMLSpanElement>(null);
  const bubbleRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const { timing, destination } = animation;
  const box = getLiquidBox(destination.rect);
  const streamLeft = getStreamX(animation) - box.left;
  const streamWidth = Math.max(2, destination.rect.width * 0.085);
  const landsOnEmpty = destination.before.length === 0;
  const mergesWithSame =
    destination.before[destination.before.length - 1] === animation.colorIndex;

  useAnimationFrame(function drawPourImpact() {
    const fill = getDestinationFill(animations, clocks.getElapsedMs);
    if (!fill) {
      return;
    }
    const elapsedMs = clocks.getElapsedMs(animation.id);
    const sinceLanding = elapsedMs - timing.landStartMs;
    const surfaceBottom = getSurfaceHeight(box, fill.surfaceSlots);
    const landingProgress =
      (elapsedMs - POUR_FALL_MS - timing.touchMs) /
      (timing.flowEndMs - timing.touchMs);
    const afterLanding = elapsedMs - timing.landEndMs;
    const intensity =
      sinceLanding < 0
        ? 0
        : afterLanding < 0
          ? 0.35 + 0.65 * getFlowRate(Math.min(landingProgress, 0.999))
          : 1 - clamp01(afterLanding / RIPPLE_FADE_MS);

    const ripple = rippleRef.current;
    if (ripple) {
      const pulse =
        1 +
        RIPPLE_PULSE_RATIO * Math.sin(elapsedMs / RIPPLE_PULSE_MS_PER_RADIAN);
      ripple.style.bottom = `${surfaceBottom}px`;
      ripple.style.opacity = String(0.85 * intensity);
      ripple.style.transform = `translate(-50%, 50%) scaleX(${pulse})`;
    }

    bubbleRefs.current.forEach((bubble, index) => {
      if (!bubble) {
        return;
      }
      const sinceSpawn = sinceLanding - index * BUBBLE_SPAWN_GAP_MS;
      const cycle = Math.floor(sinceSpawn / BUBBLE_LIFE_MS);
      const age = sinceSpawn - cycle * BUBBLE_LIFE_MS;
      const spawnedAt = timing.landStartMs + sinceSpawn - age;
      // 浅い液では泡が底に当たるため、泡を描かない。
      if (
        sinceSpawn < 0 ||
        spawnedAt > timing.landEndMs ||
        fill.surfaceSlots < BUBBLE_MIN_DEPTH_SLOTS
      ) {
        bubble.style.opacity = "0";
        return;
      }
      // 再描画しても同じ seed の泡の形を変えない。
      const seed = animation.id * 31 + index * 7 + cycle * 13;
      const progress = age / BUBBLE_LIFE_MS;
      const maxDepth = Math.min(
        surfaceBottom - 2,
        box.slotHeight * (0.25 + 0.4 * getNoise(seed)),
      );
      const depth = maxDepth * Math.sin(Math.PI * progress);
      const drift = (getNoise(seed + 1) - 0.5) * streamWidth * 3 * progress;
      bubble.style.left = `${streamLeft + drift}px`;
      bubble.style.bottom = `${surfaceBottom - depth}px`;
      bubble.style.opacity = String(
        0.85 * Math.min(1, progress / 0.08) * (1 - progress) ** 0.6,
      );
      bubble.style.transform = `translate(-50%, 50%) scale(${0.6 + 0.6 * getNoise(seed + 2)})`;
    });

    const spread = spreadRef.current;
    if (spread) {
      const progress = clamp01(sinceLanding / SPREAD_MS);
      spread.style.opacity = String(
        sinceLanding < 0 ? 0 : 0.7 * (1 - progress),
      );
      spread.style.width = `${streamWidth + (box.width * 1.1 - streamWidth) * (1 - (1 - progress) ** 2)}px`;
    }

    const mergeGlow = mergeGlowRef.current;
    if (mergeGlow) {
      const progress = clamp01(sinceLanding / MERGE_GLOW_MS);
      mergeGlow.style.opacity = String(
        sinceLanding < 0
          ? 0
          : Math.min(1, progress / 0.12) * (1 - progress) ** 1.5,
      );
    }
  });

  return (
    <>
      {mergesWithSame && (
        <span
          ref={mergeGlowRef}
          className="absolute inset-x-0 translate-y-1/2 bg-white/35 opacity-0"
          style={{
            bottom: `${getSurfaceHeight(box, destination.before.length)}px`,
            height: `${box.slotHeight * 0.6}px`,
          }}
        />
      )}
      {landsOnEmpty && (
        <span
          ref={spreadRef}
          className="absolute bottom-0 h-[3px] -translate-x-1/2 rounded-full bg-white/70 opacity-0"
          style={{ left: `${streamLeft}px` }}
        />
      )}
      {BUBBLE_IDS.map((bubbleId) => (
        <span
          key={bubbleId}
          ref={(element) => {
            bubbleRefs.current[bubbleId] = element;
          }}
          className="absolute size-[3px] rounded-full bg-white/80 opacity-0"
        />
      ))}
      <span
        ref={rippleRef}
        className="absolute h-[2px] rounded-full bg-white/85 opacity-0"
        style={{
          left: `${streamLeft}px`,
          width: `${streamWidth * 3.4}px`,
        }}
      />
    </>
  );
}
