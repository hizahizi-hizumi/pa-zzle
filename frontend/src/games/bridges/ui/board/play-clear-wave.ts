import type { BridgesBoard } from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure";
import {
  getClearWaveTiming,
  ISLAND_POP_MS,
  islandPopKeyframes,
  listClearWaveDepths,
} from "@/games/bridges/ui/board/clear-wave";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

const CLEAR_HOLD_MS = 520;
/** 光が渡る時間が無い分を足す。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;
const DECK_SPREAD_EASING = "linear";
const ISLAND_LIGHT_MS = 140;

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
      const depths = listClearWaveDepths(board, bridges, originEdge);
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
            duration: ISLAND_LIGHT_MS,
            delay:
              depthStartMs[readNumber(island, bridgesFigureParts.litIsland)] ??
              0,
            easing: MOTION_EASING.enter,
            fill: "backwards",
          }),
      );
      const pops = animateAll(
        figure.querySelectorAll(`[${bridgesFigureParts.island}]`),
        (island) =>
          island.animate?.(islandPopKeyframes, {
            duration: ISLAND_POP_MS,
            delay:
              depthStartMs[
                depths[readNumber(island, bridgesFigureParts.island)] ?? 0
              ] ?? 0,
            easing: MOTION_EASING.celebrate,
          }),
      );
      return [...decks, ...islands, ...pops];
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}
