import type { PourClocks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import { PourDestination } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourDestination";
import { PourSource } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/PourSource";
import {
  groupPourAnimationsByDestination,
  type PourAnimation,
} from "@/games/water-sort/ui/board/pour/pour-animation";

type PourAnimationLayerProps = {
  animations: readonly PourAnimation[];
  clocks: PourClocks;
  getLiftY: (bottleIndex: number) => number;
  onFinish: (animationId: number) => void;
};

export function PourAnimationLayer({
  animations,
  clocks,
  getLiftY,
  onFinish,
}: PourAnimationLayerProps) {
  return (
    <>
      {animations
        .filter(({ finished }) => !finished)
        .map((animation) => (
          <PourSource
            key={animation.id}
            animation={animation}
            clocks={clocks}
            onFinish={onFinish}
          />
        ))}
      {groupPourAnimationsByDestination(animations).map((group) => {
        const first = group[0];
        return (
          first && (
            <PourDestination
              // 同じ注ぎ先へ続けて注いでも、先の注ぎの液を描き続けるよう、最初の注ぎで見分ける。
              key={`${first.destination.bottleIndex}-${first.id}`}
              animations={group}
              clocks={clocks}
              getLiftY={getLiftY}
            />
          )
        );
      })}
    </>
  );
}
