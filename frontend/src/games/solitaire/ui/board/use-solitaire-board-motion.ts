import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { LIFT_MS } from "@/games/play-motion";
import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import type { SolitaireCard } from "@/games/solitaire/puzzle/card";
import {
  isSameSolitairePile,
  type SolitairePile,
} from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import {
  getSolitaireFoundationTop,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  SOLITAIRE_CORNER_MARK_ATTRIBUTE,
  SOLITAIRE_EMPTY_SLOT_ATTRIBUTE,
  SOLITAIRE_UNDERLAY_ATTRIBUTE,
} from "@/games/solitaire/ui/board/board-attributes";
import type { SolitaireBoardGeometry } from "@/games/solitaire/ui/board/board-geometry";
import {
  getSolitaireBump,
  getSolitaireCardMotionKey,
  listSolitaireHeldCardKeys,
  type SolitaireCardMotionKey,
} from "@/games/solitaire/ui/board/card-motion";
import { getSolitaireHeldCardLift } from "@/games/solitaire/ui/board/held-cards";
import {
  MOTION_EASING,
  playRefusalNudge,
  prefersReducedMotion,
  REFUSAL_NUDGE_MS,
  waitForAnimations,
} from "@/lib/motion";

const bumpFrontKeyframes: Keyframe[] = [{ zIndex: 1 }, { zIndex: 1 }];

const shownKeyframes: Keyframe[] = [
  { visibility: "visible" },
  { visibility: "visible" },
];

/** 動きを減らす設定で、置けない山の縁を太くして見せる長さ。 */
const REFUSAL_OUTLINE_MS = 400;
const refusalOutline = "4px solid var(--play-line-color)";
const refusalOutlineKeyframes: Keyframe[] = [
  { outline: refusalOutline, outlineOffset: "-4px" },
  { outline: refusalOutline, outlineOffset: "-4px" },
];

type SolitaireBoardMotionOptions = {
  state: SolitaireState;
  selectedSource: SolitaireSource | null;
  operation: SolitaireOperation | null;
  geometry: SolitaireBoardGeometry;
  getCardElement: (key: SolitaireCardMotionKey) => HTMLElement | undefined;
  getPileElement: (pile: SolitairePile) => HTMLElement | undefined;
  getHeldCardsUnderlayElement: () => HTMLElement | undefined;
  onCardMotionActivityChange?: (active: boolean) => void;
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

/** 選んだ札を、置き元の位置より上に持ち上げて見せる高さ。 */
function getHeldLift(
  source: SolitaireSource,
  geometry: SolitaireBoardGeometry,
): number {
  return getSolitaireHeldCardLift(
    geometry.cardWidth,
    source.pile === "column"
      ? (geometry.columnOffsets[source.columnIndex] ?? null)
      : null,
  );
}

export function useSolitaireBoardMotion({
  state,
  selectedSource,
  operation,
  geometry,
  getCardElement,
  getPileElement,
  getHeldCardsUnderlayElement,
  onCardMotionActivityChange,
}: SolitaireBoardMotionOptions) {
  const lastDrawnSourceRef = useRef(selectedSource);
  const lastDrawnStateRef = useRef(state);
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
      { duration: REFUSAL_OUTLINE_MS },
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

  const playOperationMotion = useEffectEvent(function playOperationMotion(
    current: SolitaireOperation,
  ): Animation[] {
    if (current.type !== "invalid") {
      return [];
    }
    if (prefersReducedMotion()) {
      outlinePileFront(current.pile);
      return [];
    }
    if (selectedSource === null) {
      playRefusalNudge(getPileElement(current.pile));
      return [];
    }
    if (geometry.cardWidth === 0) {
      return [];
    }
    const bump = getSolitaireBump(
      state,
      geometry,
      selectedSource,
      current.pile,
    );
    if (bump === null) {
      return [];
    }
    const heldElements = [
      ...listSolitaireHeldCardKeys(state, selectedSource).map(getCardElement),
      getHeldCardsUnderlayElement(),
    ];
    return [
      ...heldElements.flatMap((element) =>
        animateElement(element, bumpFrontKeyframes, {
          duration: REFUSAL_NUDGE_MS,
        }),
      ),
      ...heldElements.flatMap(
        (element) =>
          playRefusalNudge(element, { toward: bump.direction }) ?? [],
      ),
      ...showUnderlay(selectedSource, REFUSAL_NUDGE_MS),
      ...showCornerMark(bump.uncoveredKey, REFUSAL_NUDGE_MS),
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

  /** `source` の札を、`offsetPx` だけずれた所から、描いてある高さへ動かす。 */
  function animateHeldCards(
    source: SolitaireSource,
    offsetPx: number,
    elements: readonly (HTMLElement | undefined)[],
  ) {
    for (const element of [
      ...listSolitaireHeldCardKeys(state, source).map(getCardElement),
      ...elements,
    ]) {
      animateElement(
        element,
        [{ translate: `0px ${offsetPx}px` }, { translate: "0px 0px" }],
        { duration: LIFT_MS, easing: MOTION_EASING.settle },
      );
    }
  }

  const playSelectionMotion = useEffectEvent(function playSelectionMotion() {
    const released = lastDrawnSourceRef.current;
    const kept =
      released !== null &&
      selectedSource !== null &&
      isSameSolitairePile(released, selectedSource);
    if (kept || prefersReducedMotion() || geometry.cardWidth === 0) {
      return;
    }
    // 手を打って離れた札は、置き先へ瞬時に移すので、下ろさない。
    if (released !== null && lastDrawnStateRef.current === state) {
      animateHeldCards(released, -getHeldLift(released, geometry), []);
    }
    if (selectedSource !== null) {
      animateHeldCards(selectedSource, getHeldLift(selectedSource, geometry), [
        getHeldCardsUnderlayElement(),
      ]);
    }
  });

  // 手を打つと選びは解けるので、上の効果が打つ前の選びを読んだ後に、今の選びへ替える。
  useLayoutEffect(() => {
    playSelectionMotion();
    lastDrawnSourceRef.current = selectedSource;
    lastDrawnStateRef.current = state;
  }, [selectedSource, state]);
}
