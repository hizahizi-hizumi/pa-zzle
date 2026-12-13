import { useEffect, useEffectEvent, useLayoutEffect } from "react";

import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import { solitaireSuits } from "@/games/solitaire/puzzle/card";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import type { SolitaireState } from "@/games/solitaire/puzzle/state";
import type { SolitaireBoardGeometry } from "@/games/solitaire/ui/board/board-geometry";
import {
  SOLITAIRE_BUMP_CONTACT_OFFSET,
  SOLITAIRE_BUMP_DURATION_MS,
  SOLITAIRE_CARD_MOVE_DURATION_MS,
  SOLITAIRE_CLEAR_GLOW_DURATION_MS,
  SOLITAIRE_CLEAR_GLOW_STAGGER_MS,
  SOLITAIRE_CLEAR_HOLD_MS,
} from "@/games/solitaire/ui/board/board-motion-timing";
import {
  getSolitaireBump,
  listSolitaireMoveTravels,
  type SolitaireCardMotionKey,
} from "@/games/solitaire/ui/board/card-motion";
import {
  playAnimations,
  playRejectionShake,
  prefersReducedMotion,
  type RejectionShakeTiming,
  waitForAnimations,
} from "@/lib/motion";

const cardMoveEasing = "cubic-bezier(0.2, 0.7, 0.3, 1)";

const bumpTargetNudgePx = 3;
const bumpEasing = "ease-out";
const bumpReturnEasing = "ease-in-out";

const invalidPileShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-4px)" },
  { transform: "translateX(4px)" },
  { transform: "translateX(-2px)" },
  { transform: "translateX(0)" },
];
const invalidPileShakeTiming: RejectionShakeTiming = {
  durationMs: 220,
  easing: "ease-out",
};

const clearGlowKeyframes: Keyframe[] = [
  { transform: "scale(1)", filter: "brightness(1)" },
  { transform: "scale(1.08)", filter: "brightness(1.2)" },
  { transform: "scale(1)", filter: "brightness(1)" },
];
const clearGlowEasing = "ease-out";

const travelingZIndex = 1;

type SolitaireBoardMotionOptions = {
  state: SolitaireState;
  selectedSource: SolitaireSource | null;
  operation: SolitaireOperation | null;
  geometry: SolitaireBoardGeometry;
  getGeometry: (columnLengths: readonly number[]) => SolitaireBoardGeometry;
  getCardElement: (key: SolitaireCardMotionKey) => HTMLElement | undefined;
  getPileElement: (pile: SolitairePile) => HTMLElement | undefined;
  getSelectionFrameElement: () => HTMLElement | undefined;
  onCardMotionActivityChange?: (active: boolean) => void;
  onClearAnimationComplete?: () => void;
};

function animateElement(
  element: HTMLElement | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation[] {
  return typeof element?.animate === "function"
    ? [element.animate(keyframes, options)]
    : [];
}

export function useSolitaireBoardMotion({
  state,
  selectedSource,
  operation,
  geometry,
  getGeometry,
  getCardElement,
  getPileElement,
  getSelectionFrameElement,
  onCardMotionActivityChange,
  onClearAnimationComplete,
}: SolitaireBoardMotionOptions) {
  const changeCardMotionActivity = useEffectEvent(
    function changeCardMotionActivity(active: boolean) {
      onCardMotionActivityChange?.(active);
    },
  );
  const playOperationMotion = useEffectEvent(function playOperationMotion(
    current: SolitaireOperation,
  ): Animation[] {
    if (current.type === "invalid") {
      if (selectedSource === null) {
        playRejectionShake(
          getPileElement(current.pile),
          invalidPileShakeKeyframes,
          invalidPileShakeTiming,
        );
        return [];
      }
      if (prefersReducedMotion() || geometry.cardWidth === 0) {
        return [];
      }
      const bump = getSolitaireBump(
        { state, geometry },
        selectedSource,
        current.pile,
      );
      if (bump === null) {
        return [];
      }
      const contact = `translate(${bump.dx}px, ${bump.dy}px)`;
      const distance = Math.hypot(bump.dx, bump.dy);
      const nudge = `translate(${(bump.dx / distance) * bumpTargetNudgePx}px, ${(bump.dy / distance) * bumpTargetNudgePx}px)`;
      const bumpKeyframes: Keyframe[] = [
        { transform: "translate(0, 0)", zIndex: travelingZIndex },
        {
          offset: SOLITAIRE_BUMP_CONTACT_OFFSET,
          transform: contact,
          zIndex: travelingZIndex,
          easing: bumpReturnEasing,
        },
        { transform: "translate(0, 0)", zIndex: travelingZIndex },
      ];
      return [
        ...[
          ...bump.keys.map((key) => getCardElement(key)),
          getSelectionFrameElement(),
        ].flatMap((element) =>
          animateElement(element, bumpKeyframes, {
            duration: SOLITAIRE_BUMP_DURATION_MS,
            easing: bumpEasing,
          }),
        ),
        ...animateElement(
          getPileElement(current.pile),
          [
            { transform: "translate(0, 0)" },
            {
              offset: SOLITAIRE_BUMP_CONTACT_OFFSET,
              transform: "translate(0, 0)",
            },
            { offset: SOLITAIRE_BUMP_CONTACT_OFFSET + 0.15, transform: nudge },
            { transform: "translate(0, 0)" },
          ],
          { duration: SOLITAIRE_BUMP_DURATION_MS, easing: bumpEasing },
        ),
      ];
    }
    // 盤面の大きさを測る前（再読み込みで直前の手を読み戻したときなど）は、札の位置が決まらないので動かさない。
    if (
      current.type !== "moved" ||
      prefersReducedMotion() ||
      geometry.cardWidth === 0
    ) {
      return [];
    }
    const before = {
      state: current.stateBefore,
      geometry: getGeometry(
        current.stateBefore.columns.map((column) => column.length),
      ),
    };
    return listSolitaireMoveTravels(current.move, before, {
      state,
      geometry,
    }).flatMap(({ key, from, to }) =>
      animateElement(
        getCardElement(key),
        [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`,
            zIndex: travelingZIndex,
          },
          { transform: "translate(0, 0)", zIndex: travelingZIndex },
        ],
        { duration: SOLITAIRE_CARD_MOVE_DURATION_MS, easing: cardMoveEasing },
      ),
    );
  });

  useLayoutEffect(() => {
    if (operation === null) {
      return;
    }
    const animations = playOperationMotion(operation);
    if (animations.length === 0) {
      return;
    }
    changeCardMotionActivity(true);
    const stopWaiting = waitForAnimations(animations, () =>
      changeCardMotionActivity(false),
    );
    return () => {
      stopWaiting();
      for (const animation of animations) {
        animation.finish();
      }
      changeCardMotionActivity(false);
    };
  }, [operation]);

  const clearingOperationId =
    operation?.type === "moved" && operation.isClearingMove
      ? operation.id
      : null;
  const finishClearAnimation = useEffectEvent(function finishClearAnimation() {
    onClearAnimationComplete?.();
  });
  const animateClearGlow = useEffectEvent(function animateClearGlow() {
    return solitaireSuits.flatMap((suit, index) =>
      animateElement(
        getPileElement({ pile: "foundation", suit }),
        clearGlowKeyframes,
        {
          duration: SOLITAIRE_CLEAR_GLOW_DURATION_MS,
          delay:
            SOLITAIRE_CARD_MOVE_DURATION_MS +
            index * SOLITAIRE_CLEAR_GLOW_STAGGER_MS,
          easing: clearGlowEasing,
        },
      ),
    );
  });
  useEffect(() => {
    if (clearingOperationId === null) {
      return;
    }
    return playAnimations({
      animate: animateClearGlow,
      completion: { type: "after-animations", holdMs: SOLITAIRE_CLEAR_HOLD_MS },
      reducedMotionHoldMs: SOLITAIRE_CLEAR_HOLD_MS,
      unanimatedHoldMs: SOLITAIRE_CLEAR_HOLD_MS,
      onFinished: finishClearAnimation,
    });
  }, [clearingOperationId]);
}
