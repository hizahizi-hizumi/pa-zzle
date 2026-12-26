import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";

import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import {
  type SolitaireCard,
  solitaireSuits,
} from "@/games/solitaire/puzzle/card";
import {
  isSameSolitairePile,
  type SolitairePile,
} from "@/games/solitaire/puzzle/pile-selection";
import type {
  SolitaireMove,
  SolitaireSource,
} from "@/games/solitaire/puzzle/rules";
import {
  getSolitaireFoundationTop,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  SOLITAIRE_BAND_MARK_ATTRIBUTE,
  SOLITAIRE_CORNER_MARK_ATTRIBUTE,
  SOLITAIRE_EMPTY_SLOT_ATTRIBUTE,
  SOLITAIRE_UNDERLAY_ATTRIBUTE,
} from "@/games/solitaire/ui/board/board-attributes";
import type { SolitaireBoardGeometry } from "@/games/solitaire/ui/board/board-geometry";
import {
  SOLITAIRE_BUMP_CONTACT_OFFSET,
  SOLITAIRE_BUMP_DURATION_MS,
  SOLITAIRE_CARD_MOVE_DURATION_MS,
  SOLITAIRE_CLEAR_GLOW_DURATION_MS,
  SOLITAIRE_CLEAR_GLOW_STAGGER_MS,
  SOLITAIRE_CLEAR_HOLD_MS,
  SOLITAIRE_REFUSAL_OUTLINE_MS,
} from "@/games/solitaire/ui/board/board-motion-timing";
import {
  getSolitaireArrivalPile,
  getSolitaireBump,
  getSolitaireCardMotionKey,
  listSolitaireColumnShifts,
  listSolitaireMoveTravels,
  type SolitaireCardMotionKey,
} from "@/games/solitaire/ui/board/card-motion";
import { getSolitaireHeldCardLift } from "@/games/solitaire/ui/board/held-cards";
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

const shownKeyframes: Keyframe[] = [
  { visibility: "visible" },
  { visibility: "visible" },
];
const hiddenKeyframes: Keyframe[] = [
  { visibility: "hidden" },
  { visibility: "hidden" },
];

const refusalOutline = "4px solid var(--play-line-color)";
const refusalOutlineKeyframes: Keyframe[] = [
  { outline: refusalOutline, outlineOffset: "-4px" },
  { outline: refusalOutline, outlineOffset: "-4px", offset: 0.6 },
  { outline: "4px solid transparent", outlineOffset: "-4px" },
];

type SolitaireBoardMotionOptions = {
  state: SolitaireState;
  selectedSource: SolitaireSource | null;
  operation: SolitaireOperation | null;
  geometry: SolitaireBoardGeometry;
  getGeometry: (columnLengths: readonly number[]) => SolitaireBoardGeometry;
  getCardElement: (key: SolitaireCardMotionKey) => HTMLElement | undefined;
  getPileElement: (pile: SolitairePile) => HTMLElement | undefined;
  getHeldCardsUnderlayElement: () => HTMLElement | undefined;
  onCardMotionActivityChange?: (active: boolean) => void;
  onClearAnimationComplete?: () => void;
};

function animateElement(
  element: Element | null | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation[] {
  return typeof element?.animate === "function"
    ? [element.animate(keyframes, options)]
    : [];
}

function getTopCardKey(
  state: SolitaireState,
  pile: SolitairePile,
): SolitaireCardMotionKey | null {
  function toKey(card: SolitaireCard | null | undefined) {
    return card === null || card === undefined
      ? null
      : getSolitaireCardMotionKey(card);
  }
  switch (pile.pile) {
    case "stock":
      return state.stock.length > 0 ? "stock" : null;
    case "waste":
      return toKey(state.waste.at(-1));
    case "column":
      return toKey(state.columns[pile.columnIndex]?.at(-1));
    case "foundation":
      return toKey(getSolitaireFoundationTop(state.foundations, pile.suit));
  }
}

/** 選んで持ち上げた札を動かすときに、置き元の位置より上に見えている高さ。 */
function getStartLift(
  move: SolitaireMove,
  heldSource: SolitaireSource | null,
  geometry: SolitaireBoardGeometry,
): number {
  if (
    move.kind !== "transfer" ||
    heldSource === null ||
    !isSameSolitairePile(heldSource, move.source)
  ) {
    return 0;
  }
  return getSolitaireHeldCardLift(
    geometry.cardWidth,
    move.source.pile === "column"
      ? (geometry.columnOffsets[move.source.columnIndex] ?? null)
      : null,
  );
}

export function useSolitaireBoardMotion({
  state,
  selectedSource,
  operation,
  geometry,
  getGeometry,
  getCardElement,
  getPileElement,
  getHeldCardsUnderlayElement,
  onCardMotionActivityChange,
  onClearAnimationComplete,
}: SolitaireBoardMotionOptions) {
  const lastDrawnSourceRef = useRef(selectedSource);
  const changeCardMotionActivity = useEffectEvent(
    function changeCardMotionActivity(active: boolean) {
      onCardMotionActivityChange?.(active);
    },
  );
  function getCardFaceElement(key: SolitaireCardMotionKey) {
    return getCardElement(key)?.firstElementChild;
  }

  function outlinePileFront(pile: SolitairePile) {
    const topKey = getTopCardKey(state, pile);
    animateElement(
      topKey === null
        ? getPileElement(pile)?.querySelector(
            `[${SOLITAIRE_EMPTY_SLOT_ATTRIBUTE}]`,
          )
        : getCardFaceElement(topKey),
      refusalOutlineKeyframes,
      { duration: SOLITAIRE_REFUSAL_OUTLINE_MS },
    );
  }

  function showUnderlay(pile: SolitairePile, durationMs: number): Animation[] {
    return animateElement(
      getPileElement(pile)?.querySelector(`[${SOLITAIRE_UNDERLAY_ATTRIBUTE}]`),
      shownKeyframes,
      { duration: durationMs },
    );
  }

  function showCornerMark(
    key: SolitaireCardMotionKey | null,
    durationMs: number,
  ): Animation[] {
    return animateElement(
      key === null
        ? undefined
        : getCardElement(key)?.querySelector(
            `[${SOLITAIRE_CORNER_MARK_ATTRIBUTE}]`,
          ),
      shownKeyframes,
      { duration: durationMs },
    );
  }

  /** 札が着く前に大きな印が覆われても印が読めるよう、小さな印は途中から見せる。 */
  function hideBandMarkUntilCovered(
    key: SolitaireCardMotionKey | null,
  ): Animation[] {
    return animateElement(
      key === null
        ? undefined
        : getCardElement(key)?.querySelector(
            `[${SOLITAIRE_BAND_MARK_ATTRIBUTE}]`,
          ),
      hiddenKeyframes,
      { duration: SOLITAIRE_CARD_MOVE_DURATION_MS / 2 },
    );
  }

  const playOperationMotion = useEffectEvent(function playOperationMotion(
    current: SolitaireOperation,
  ): Animation[] {
    if (current.type === "invalid") {
      if (prefersReducedMotion()) {
        outlinePileFront(current.pile);
        return [];
      }
      if (selectedSource === null) {
        playRejectionShake(
          getPileElement(current.pile),
          invalidPileShakeKeyframes,
          invalidPileShakeTiming,
        );
        return [];
      }
      if (geometry.cardWidth === 0) {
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
          getHeldCardsUnderlayElement(),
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
        ...showUnderlay(selectedSource, SOLITAIRE_BUMP_DURATION_MS),
        ...showCornerMark(bump.uncoveredKey, SOLITAIRE_BUMP_DURATION_MS),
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
    const startLift = getStartLift(
      current.move,
      lastDrawnSourceRef.current,
      before.geometry,
    );
    const after = { state, geometry };
    const columnShifts = listSolitaireColumnShifts(before, after).flatMap(
      ({ key, from, to }) =>
        animateElement(
          getCardElement(key),
          [
            { transform: `translate(0, ${from.top - to.top}px)` },
            { transform: "translate(0, 0)" },
          ],
          { duration: SOLITAIRE_CARD_MOVE_DURATION_MS, easing: cardMoveEasing },
        ),
    );
    const travels = listSolitaireMoveTravels(
      current.move,
      before,
      after,
    ).flatMap(({ key, from, to }) =>
      animateElement(
        getCardElement(key),
        [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - startLift - to.top}px)`,
            zIndex: travelingZIndex,
          },
          { transform: "translate(0, 0)", zIndex: travelingZIndex },
        ],
        { duration: SOLITAIRE_CARD_MOVE_DURATION_MS, easing: cardMoveEasing },
      ),
    );
    const arrivalPile = getSolitaireArrivalPile(current.move, before);
    if (arrivalPile === null) {
      return [...columnShifts, ...travels];
    }
    const coveredKey =
      arrivalPile.pile === "column"
        ? getTopCardKey(before.state, arrivalPile)
        : null;
    return [
      ...columnShifts,
      ...travels,
      ...showUnderlay(arrivalPile, SOLITAIRE_CARD_MOVE_DURATION_MS),
      ...showCornerMark(coveredKey, SOLITAIRE_CARD_MOVE_DURATION_MS),
      ...hideBandMarkUntilCovered(coveredKey),
    ];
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

  // 手を打つと選びは解けるので、上の効果が打つ前の選びを読んだ後に、今の選びへ替える。
  useLayoutEffect(() => {
    lastDrawnSourceRef.current = selectedSource;
  }, [selectedSource]);

  const clearingOperationId =
    operation?.type === "moved" && operation.isClearingMove
      ? operation.id
      : null;
  const finishClearAnimation = useEffectEvent(function finishClearAnimation() {
    onClearAnimationComplete?.();
  });
  const animateClearGlow = useEffectEvent(function animateClearGlow() {
    return solitaireSuits.flatMap((suit, index) => {
      const topKey = getTopCardKey(state, { pile: "foundation", suit });
      return animateElement(
        // 山ごと照らすと、始まるのを待つ間も山の中に重なり順が閉じ、最後に飛んでくる札がほかの山の下に隠れる。
        topKey === null ? null : getCardFaceElement(topKey),
        clearGlowKeyframes,
        {
          duration: SOLITAIRE_CLEAR_GLOW_DURATION_MS,
          delay:
            SOLITAIRE_CARD_MOVE_DURATION_MS +
            index * SOLITAIRE_CLEAR_GLOW_STAGGER_MS,
          easing: clearGlowEasing,
        },
      );
    });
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
