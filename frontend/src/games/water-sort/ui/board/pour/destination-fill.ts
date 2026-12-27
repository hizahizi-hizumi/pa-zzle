import type { PourAnimation } from "@/games/water-sort/ui/board/pour/pour-animation";
import { getLandedRatio } from "@/games/water-sort/ui/board/pour/pour-timing";

export type DestinationFill = {
  baseSlots: number;
  incoming: {
    colorIndex: number;
    fromSlot: number;
    toSlot: number;
  } | null;
  surfaceSlots: number;
};

/** animations は同じ注ぎ先への注ぎを成立順に並べたもの。同色の試薬しか続けて注げないためひとつの層になる。 */
export function getDestinationFill(
  animations: readonly PourAnimation[],
  getElapsedMs: (animationId: number) => number,
): DestinationFill | null {
  const first = animations[0];
  if (!first) {
    return null;
  }
  const base = first.destination.before;
  const landedSlots = animations.reduce((sum, animation) => {
    const slotCount =
      animation.destination.after.length - animation.destination.before.length;
    return (
      sum +
      slotCount * getLandedRatio(animation.timing, getElapsedMs(animation.id))
    );
  }, 0);
  const surfaceSlots = base.length + landedSlots;
  if (landedSlots <= 0) {
    return { baseSlots: base.length, incoming: null, surfaceSlots };
  }
  let fromSlot = base.length;
  while (fromSlot > 0 && base[fromSlot - 1] === first.colorIndex) {
    fromSlot -= 1;
  }
  return {
    baseSlots: base.length,
    incoming: { colorIndex: first.colorIndex, fromSlot, toSlot: surfaceSlots },
    surfaceSlots,
  };
}
