import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import { readHeldTubeLiftY } from "@/games/water-sort/ui/board/held-tube";
import { createPourClocks } from "@/games/water-sort/ui/board/pour/PourAnimationLayer/animation-view";
import {
  addPourAnimation,
  createPourAnimation,
  finishPourAnimation,
  hurryPourAnimationsForBottle,
  type PourAnimation,
} from "@/games/water-sort/ui/board/pour/pour-animation";
import type { BottleRect } from "@/games/water-sort/ui/board/pour/pour-path";
import { prefersReducedMotion } from "@/lib/motion";

type UsePourAnimationsOptions = {
  operation: WaterSortOperation | null;
  bottleRefs: RefObject<Array<HTMLButtonElement | null>>;
  onActivityChange?: (active: boolean) => void;
  onClearingPourEnd: (operationId: number) => void;
};

export function usePourAnimations({
  operation,
  bottleRefs,
  onActivityChange,
  onClearingPourEnd,
}: UsePourAnimationsOptions) {
  const [animations, setAnimations] = useState<readonly PourAnimation[]>([]);
  const [clocks] = useState(createPourClocks);
  const animationsRef = useRef<readonly PourAnimation[]>([]);
  const activeRef = useRef(false);
  const processedPourIdsRef = useRef(new Set<number>());

  const replaceAnimations = useCallback(
    (next: readonly PourAnimation[]) => {
      animationsRef.current = next;
      setAnimations(next);

      const active = next.length > 0;
      if (activeRef.current !== active) {
        activeRef.current = active;
        onActivityChange?.(active);
      }
    },
    [onActivityChange],
  );

  const finishAnimation = useCallback(
    (animationId: number) => {
      const current = animationsRef.current;
      const animation = current.find(({ id }) => id === animationId);
      if (!animation || animation.finished) {
        return;
      }

      replaceAnimations(finishPourAnimation(current, animationId));
      if (animation.isClearingMove) {
        onClearingPourEnd(animation.id);
      }
    },
    [onClearingPourEnd, replaceAnimations],
  );

  const hurryForBottleInteraction = useCallback(
    (bottleIndex: number) => {
      replaceAnimations(
        hurryPourAnimationsForBottle(animationsRef.current, bottleIndex),
      );
    },
    [replaceAnimations],
  );

  const getLiftY = useCallback(
    (bottleIndex: number) => {
      const bottle = bottleRefs.current[bottleIndex];
      return bottle ? readHeldTubeLiftY(bottle) : 0;
    },
    [bottleRefs],
  );

  useLayoutEffect(() => {
    if (!operation) {
      processedPourIdsRef.current.clear();
      replaceAnimations([]);
      return;
    }
    if (operation.type !== "poured") {
      return;
    }
    if (processedPourIdsRef.current.has(operation.id)) {
      return;
    }
    processedPourIdsRef.current.add(operation.id);

    const sourceBottle = bottleRefs.current[operation.sourceBottleIndex];
    const destinationBottle =
      bottleRefs.current[operation.destinationBottleIndex];
    const cannotAnimate =
      !sourceBottle ||
      !destinationBottle ||
      typeof sourceBottle.animate !== "function" ||
      prefersReducedMotion();

    if (cannotAnimate) {
      if (operation.isClearingMove) {
        onClearingPourEnd(operation.id);
      }
      return;
    }

    const sourceRect = captureRestingRect(sourceBottle);
    const destinationRect = captureRestingRect(destinationBottle);
    if (!sourceRect || !destinationRect) {
      if (operation.isClearingMove) {
        onClearingPourEnd(operation.id);
      }
      return;
    }

    const animation = createPourAnimation(
      operation,
      {
        sourceRect,
        destinationRect,
        viewportWidth: document.documentElement.clientWidth,
      },
      animationsRef.current,
    );
    if (!animation) {
      if (operation.isClearingMove) {
        onClearingPourEnd(operation.id);
      }
      return;
    }

    replaceAnimations(addPourAnimation(animationsRef.current, animation));
  }, [bottleRefs, onClearingPourEnd, operation, replaceAnimations]);

  return {
    animations,
    clocks,
    getLiftY,
    finishAnimation,
    hurryForBottleInteraction,
  };
}

function captureRestingRect(element: HTMLElement): BottleRect | null {
  const rect = element.getBoundingClientRect();
  const liftY = readHeldTubeLiftY(element);
  const restingRect = {
    left: rect.left,
    top: rect.top - liftY,
    width: rect.width,
    height: rect.height,
  };
  const values = Object.values(restingRect);
  if (values.some((value) => !Number.isFinite(value))) {
    return null;
  }

  return restingRect;
}
