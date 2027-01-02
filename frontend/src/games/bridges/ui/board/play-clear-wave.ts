import type { BridgesBoard } from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure";
import { getClearWaveTiming } from "@/games/bridges/ui/board/clear-wave";
import {
  CLEAR_HOLD_MS,
  CLEAR_PART_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const DECK_SPREAD_EASING = "linear";

function collapsedTransform(axis: string | null): string {
  return axis === "y" ? "scale(1, 0)" : "scale(0, 1)";
}

const fadeInKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

function animateAll(
  elements: Iterable<Element>,
  animate: (element: Element) => Animation | undefined,
): Animation[] {
  return [...elements].flatMap((element) => {
    const animation = animate(element);
    return animation ? [animation] : [];
  });
}

function readNumber(element: Element, attribute: string): number {
  return Number(element.getAttribute(attribute));
}

export function playClearWave(
  figure: SVGSVGElement | null,
  board: BridgesBoard,
  bridges: readonly BridgeCount[],
  originEdge: number | null,
  onFinished: () => void,
): () => void {
  return playAnimations({
    animate() {
      if (!figure) {
        return [];
      }
      const { depthStartMs, stepMs } = getClearWaveTiming(
        board,
        bridges,
        originEdge,
      );
      const decks = animateAll(
        figure.querySelectorAll(`[${bridgesFigureParts.litDeck}]`),
        (deck) => {
          const delay =
            depthStartMs[readNumber(deck, bridgesFigureParts.litDeck)] ?? 0;
          if (deck.getAttribute("data-spread") === "fade") {
            return deck.animate?.(fadeInKeyframes, {
              duration: stepMs,
              delay,
              easing: MOTION_EASING.enter,
              fill: "backwards",
            });
          }
          return deck.animate?.(
            [
              { transform: collapsedTransform(deck.getAttribute("data-axis")) },
              { transform: "none" },
            ],
            {
              duration: stepMs,
              delay,
              easing: DECK_SPREAD_EASING,
              fill: "backwards",
            },
          );
        },
      );
      const islands = animateAll(
        figure.querySelectorAll(`[${bridgesFigureParts.litIsland}]`),
        (island) =>
          island.animate?.(fadeInKeyframes, {
            duration: CLEAR_PART_MS,
            delay:
              depthStartMs[readNumber(island, bridgesFigureParts.litIsland)] ??
              0,
            easing: MOTION_EASING.enter,
            fill: "backwards",
          }),
      );
      return [...decks, ...islands];
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}
