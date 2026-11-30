import { useRef } from "react";
import { getDestinationFill } from "@/games/water-sort/ui/board/pour/destination-fill";
import type { PourClocks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import {
  getLiquidBox,
  getStreamX,
} from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination/stream-geometry";
import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import {
  getFlowRate,
  POUR_FALL_MS,
} from "@/games/water-sort/ui/board/pour/pour-timing";
import { useAnimationFrame } from "@/games/water-sort/ui/board/pour/use-animation-frame";

type PourImpactProps = {
  animation: PourAnimation;
  /** 同じ注ぎ先への注ぎ。乱れは、それらが積んだ今の液面に出す。 */
  animations: readonly PourAnimation[];
  clocks: PourClocks;
};

const BUBBLE_IDS = [0, 1, 2, 3] as const;
/** 泡1つが、流れに押し込まれてから液面へ戻るまでの長さと、泡どうしの生まれる間。 */
const BUBBLE_LIFE_MS = 380;
const BUBBLE_SPAWN_GAP_MS = 95;
/** 泡を出すのに要る液の深さ（段）。浅いと泡が底に当たる。 */
const BUBBLE_MIN_DEPTH_SLOTS = 0.3;
/** 液面の細かな揺れの、横に伸び縮みする量（幅に対する割合）と、揺れの速さ（1 rad 進む ms）。 */
const RIPPLE_PULSE_RATIO = 0.18;
const RIPPLE_PULSE_MS_PER_RADIAN = 31;
/** 流れが止んでから、液面の乱れが静まるまで。 */
const RIPPLE_FADE_MS = 90;
/** 空の試験管の底に当たった液が、底いっぱいに広がるまで。 */
const SPREAD_MS = 200;
/** 同じ試薬に当たった所が明るむ長さ。 */
const MERGE_GLOW_MS = 420;

/** 泡の大きさ・深さ・横のずれを決める、注ぎと泡ごとに決まった乱数（0〜1）。 */
function getNoise(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * 流れが液面（空なら底）に当たった所の小さな乱れを、平らな白い面で描く。
 * 液面が細かく揺れ（液面に沿う細い帯）、流れに押し込まれた泡（丸）が液面へ戻る。
 * 空の試験管では、底に当たった液が底いっぱいに広がる（底に沿う帯）。
 * 同じ試薬の上に注ぐと、それまでの液面がふっと明るんで（液面に沿う帯）、それまでの液と溶け合う。
 */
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
    const surfaceBottom = fill.surfaceSlots * box.slotHeight;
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
      if (
        sinceSpawn < 0 ||
        spawnedAt > timing.landEndMs ||
        fill.surfaceSlots < BUBBLE_MIN_DEPTH_SLOTS
      ) {
        bubble.style.opacity = "0";
        return;
      }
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
            bottom: `${destination.before.length * 25}%`,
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
