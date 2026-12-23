import { useLayoutEffect, useRef } from "react";

import { yardColors } from "@/games/make-24/ui/worlds/world-e/yard-colors";
import { LANE_HEIGHT } from "@/games/make-24/ui/worlds/world-e/yard-layout";
import { GO_MS } from "@/games/make-24/ui/worlds/world-e/yard-motion";

/** 進路が開いていく音の段に合わせる。 */
const STEP_DELAYS_MS = [700, 800, 900];

type SignalProps = { going: boolean; reducedMotion: boolean };

/** 線路をまたぐ信号橋。解いている間は赤のまま変わらない。 */
export function Signal({ going, reducedMotion }: SignalProps) {
  const { red, green, lampOff, paint, steel, shadow } = yardColors;
  const bridgeRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!going || reducedMotion) {
      return;
    }
    const total = GO_MS + 100;
    const animations = [...(bridgeRef.current?.children ?? [])].map(
      (lamp, index) =>
        lamp.animate(
          [
            {
              backgroundColor: index === 0 ? red : lampOff,
              easing: "step-end",
            },
            {
              backgroundColor: paint,
              easing: "step-end",
              offset: STEP_DELAYS_MS[index]! / total,
            },
            { backgroundColor: green, offset: GO_MS / total },
            { backgroundColor: green },
          ],
          total,
        ),
    );
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [going, reducedMotion]);

  return (
    <div
      ref={bridgeRef}
      aria-hidden="true"
      className="absolute flex flex-col items-center justify-between"
      style={{
        left: "41.2cqw",
        top: "2cqw",
        width: "8cqw",
        height: `${LANE_HEIGHT - 4}cqw`,
        padding: "2.2cqw 0",
        borderRadius: "1cqw",
        backgroundColor: steel,
        boxShadow: `1.6cqw 1.6cqw 0 ${shadow}`,
      }}
    >
      {STEP_DELAYS_MS.map((delay, index) => (
        <span
          key={delay}
          className="rounded-full"
          style={{
            width: "6cqw",
            height: "6cqw",
            backgroundColor: going ? green : index === 0 ? red : lampOff,
          }}
        />
      ))}
    </div>
  );
}
