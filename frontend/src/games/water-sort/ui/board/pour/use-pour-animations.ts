import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import {
  readHeldTubeLiftY,
  readHeldTubeTiltDeg,
} from "@/games/water-sort/ui/board/held-tube";
import {
  addPourAnimation,
  createPourAnimation,
  interruptPourAnimationsForBottle,
  type PourAnimation,
} from "@/games/water-sort/ui/board/pour/pour-animation";
import type {
  BottleRect,
  PourBounds,
} from "@/games/water-sort/ui/board/pour/pour-path";
import { measureHeldClampSide } from "@/games/water-sort/ui/board/test-tube/clamp-side";
import { prefersReducedMotion } from "@/lib/motion";

type UsePourAnimationsOptions = {
  operation: WaterSortOperation | null;
  bottleRefs: RefObject<Array<HTMLButtonElement | null>>;
  tubeRefs: RefObject<Array<HTMLElement | null>>;
  boardAreaRef: RefObject<HTMLElement | null>;
  onActivityChange?: (active: boolean) => void;
  onClearingPourEnd: (operationId: number) => void;
};

export function usePourAnimations({
  operation,
  bottleRefs,
  tubeRefs,
  boardAreaRef,
  onActivityChange,
  onClearingPourEnd,
}: UsePourAnimationsOptions) {
  const [animations, setAnimations] = useState<readonly PourAnimation[]>([]);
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
      if (!animation) {
        return;
      }

      replaceAnimations(current.filter(({ id }) => id !== animationId));
      if (animation.isClearingMove) {
        onClearingPourEnd(animation.id);
      }
    },
    [onClearingPourEnd, replaceAnimations],
  );

  const interruptForBottleInteraction = useCallback(
    (bottleIndex: number) => {
      replaceAnimations(
        interruptPourAnimationsForBottle(animationsRef.current, bottleIndex),
      );
    },
    [replaceAnimations],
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
    const sourceTube = tubeRefs.current[operation.sourceBottleIndex];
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

    const sourceLiftY = readHeldTubeLiftY(sourceBottle);
    const sourceRect = captureRestingRect(sourceBottle, sourceLiftY);
    const destinationRect = captureRestingRect(
      destinationBottle,
      readHeldTubeLiftY(destinationBottle),
    );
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
        sourceLiftY,
        sourceTiltDeg: sourceTube ? readHeldTubeTiltDeg(sourceTube) : 0,
        sourceHeldClampSide: measureHeldClampSide(
          sourceBottle,
          boardAreaRef.current,
        ),
        destinationRect,
        bounds: capturePourBounds(sourceBottle),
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
  }, [
    bottleRefs,
    tubeRefs,
    boardAreaRef,
    onClearingPourEnd,
    operation,
    replaceAnimations,
  ]);

  return {
    animations,
    finishAnimation,
    interruptForBottleInteraction,
  };
}

function captureRestingRect(
  element: HTMLElement,
  liftY: number,
): BottleRect | null {
  const rect = element.getBoundingClientRect();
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

const POUR_EDGE_MARGIN_PX = 4;

/** 見出しの余白ではなく、実際に描かれた文字とボタンにかからないようにする。 */
function measureHeadingContentBottom(element: HTMLElement): number {
  const main = element.closest("main");
  const bottoms: number[] = [];
  for (
    let sibling = main?.previousElementSibling;
    sibling;
    sibling = sibling.previousElementSibling
  ) {
    const { position } = getComputedStyle(sibling);
    if (position === "absolute" || position === "fixed") {
      continue;
    }
    for (const child of sibling.children) {
      bottoms.push(child.getBoundingClientRect().bottom);
    }
  }
  return bottoms.length > 0 ? Math.max(...bottoms) : 0;
}

function capturePourBounds(element: HTMLElement): PourBounds {
  const viewportWidth = document.documentElement.clientWidth;
  return {
    top: measureHeadingContentBottom(element) + POUR_EDGE_MARGIN_PX,
    left: POUR_EDGE_MARGIN_PX,
    right: viewportWidth - POUR_EDGE_MARGIN_PX,
  };
}
