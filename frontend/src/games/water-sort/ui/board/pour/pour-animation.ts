import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import type { WaterSortBottle } from "@/games/water-sort/puzzle/state";
import {
  type BottleRect,
  type PourPath,
  planPourPath,
} from "@/games/water-sort/ui/board/pour/pour-path";
import {
  getPourTiming,
  type PourTiming,
} from "@/games/water-sort/ui/board/pour/pour-timing";

type PourOperation = Extract<WaterSortOperation, { type: "poured" }>;

type PourAnimationBottle = {
  bottleIndex: number;
  before: WaterSortBottle;
  after: WaterSortBottle;
  /** 持ち上げる前の位置。持ち上げ量は別に足す。 */
  rect: BottleRect;
};

export type PourAnimation = {
  id: number;
  source: PourAnimationBottle;
  destination: PourAnimationBottle;
  colorIndex: number;
  isClearingMove: boolean;
  timing: PourTiming;
  path: PourPath;
  /** 次の操作で使われた。注ぎ元をすぐ戻し、残りの液をすぐ入れ終える。 */
  hurried: boolean;
  /** 注ぎ元は盤面に戻り、注ぎ先の液だけを、同じ注ぎ先へのほかの注ぎと一緒に描いている。 */
  finished: boolean;
  /** この注ぎでは描かなくなった試験管。盤面か、後の注ぎが描く。 */
  releasedBottleIndexes: readonly number[];
};

export type PourPlacement = {
  sourceRect: BottleRect;
  destinationRect: BottleRect;
  viewportWidth: number;
};

export function getPouredSlotCount(operation: PourOperation): number {
  const before = operation.stateBefore[operation.destinationBottleIndex] ?? [];
  const after = operation.stateAfter[operation.destinationBottleIndex] ?? [];
  return after.length - before.length;
}

export function createPourAnimation(
  operation: PourOperation,
  placement: PourPlacement,
  active: readonly PourAnimation[],
): PourAnimation | null {
  const sourceBefore = operation.stateBefore[operation.sourceBottleIndex] ?? [];
  const sourceAfter = operation.stateAfter[operation.sourceBottleIndex] ?? [];
  const colorIndex = sourceBefore[sourceBefore.length - 1];
  if (colorIndex === undefined) {
    return null;
  }
  const timing = getPourTiming(getPouredSlotCount(operation));
  const occupying = active.findLast(
    (animation) =>
      animation.destination.bottleIndex === operation.destinationBottleIndex &&
      !animation.releasedBottleIndexes.includes(animation.source.bottleIndex),
  );

  return {
    id: operation.id,
    source: {
      bottleIndex: operation.sourceBottleIndex,
      before: sourceBefore,
      after: sourceAfter,
      rect: placement.sourceRect,
    },
    destination: {
      bottleIndex: operation.destinationBottleIndex,
      before: operation.stateBefore[operation.destinationBottleIndex] ?? [],
      after: operation.stateAfter[operation.destinationBottleIndex] ?? [],
      rect: placement.destinationRect,
    },
    colorIndex,
    isClearingMove: operation.isClearingMove,
    timing,
    hurried: false,
    finished: false,
    releasedBottleIndexes: [],
    path: planPourPath({
      source: placement.sourceRect,
      destination: placement.destinationRect,
      sourceSlotsBefore: sourceBefore.length,
      sourceSlotsAfter: sourceAfter.length,
      timing,
      viewportWidth: placement.viewportWidth,
      occupiedDirection: occupying?.path.direction ?? null,
    }),
  };
}

export function addPourAnimation(
  current: readonly PourAnimation[],
  next: PourAnimation,
): readonly PourAnimation[] {
  return [
    ...current.map((active) =>
      canAnimateConcurrently(active, next)
        ? active
        : releaseBottles(
            active,
            involves(active, next.source.bottleIndex)
              ? [next.source.bottleIndex]
              : [],
          ),
    ),
    next,
  ];
}

/** 終えた注ぎを外す。注ぎ先の液を減らして見せないよう、同じ注ぎ先への注ぎがすべて終わるまで残す。 */
export function finishPourAnimation(
  current: readonly PourAnimation[],
  animationId: number,
): readonly PourAnimation[] {
  const next = current.map((animation) =>
    animation.id === animationId
      ? {
          ...animation,
          finished: true,
          releasedBottleIndexes: [
            ...animation.releasedBottleIndexes,
            animation.source.bottleIndex,
          ],
        }
      : animation,
  );
  return next.filter(
    (animation) =>
      !animation.finished ||
      next.some(
        (other) =>
          !other.finished &&
          other.destination.bottleIndex === animation.destination.bottleIndex,
      ),
  );
}

/** 選んだ試験管が関わる注ぎを急がせる。 */
export function hurryPourAnimationsForBottle(
  current: readonly PourAnimation[],
  bottleIndex: number,
): readonly PourAnimation[] {
  return current.map((active) =>
    involves(active, bottleIndex) ? releaseBottles(active, []) : active,
  );
}

function involves(animation: PourAnimation, bottleIndex: number): boolean {
  return (
    animation.source.bottleIndex === bottleIndex ||
    animation.destination.bottleIndex === bottleIndex
  );
}

function releaseBottles(
  animation: PourAnimation,
  bottleIndexes: readonly number[],
): PourAnimation {
  return {
    ...animation,
    hurried: true,
    releasedBottleIndexes: [
      ...new Set([
        ...animation.releasedBottleIndexes,
        animation.source.bottleIndex,
        ...bottleIndexes,
      ]),
    ],
  };
}

/** 注ぐ演出が、盤面の代わりに描いている試験管。 */
export function getAnimatedBottleIndexes(
  animations: readonly PourAnimation[],
): ReadonlySet<number> {
  return new Set(
    animations.flatMap((animation) =>
      [animation.source.bottleIndex, animation.destination.bottleIndex].filter(
        (index) => !animation.releasedBottleIndexes.includes(index),
      ),
    ),
  );
}

export function groupPourAnimationsByDestination(
  animations: readonly PourAnimation[],
): readonly (readonly PourAnimation[])[] {
  const groups = new Map<number, PourAnimation[]>();

  for (const animation of animations) {
    const destinationBottleIndex = animation.destination.bottleIndex;
    if (animation.releasedBottleIndexes.includes(destinationBottleIndex)) {
      continue;
    }
    const current = groups.get(destinationBottleIndex) ?? [];
    current.push(animation);
    groups.set(destinationBottleIndex, current);
  }

  return [...groups.values()];
}

function canAnimateConcurrently(
  active: PourAnimation,
  next: PourAnimation,
): boolean {
  return (
    active.source.bottleIndex !== next.source.bottleIndex &&
    active.destination.bottleIndex !== next.source.bottleIndex &&
    active.source.bottleIndex !== next.destination.bottleIndex
  );
}
