import { useState } from "react";
import type {
  Make24WorldEvent,
  Make24WorldProps,
} from "@/games/make-24/ui/worlds/world-contract";
import type { Suit } from "@/games/make-24/ui/worlds/world-f/SuitPip";

type Cards = Make24WorldProps["cards"];
/** 置き場所ごとの、使った札のスート。式の左から順に並ぶ。 */
type SuitPiles = readonly (readonly Suit[])[];

export const suits = ["spade", "heart", "diamond", "club"] as const;

/** まだ合わせていない札は置き場所のスートにし、残りを束に配る。 */
function dealSuits(cards: Cards): SuitPiles {
  const rest = suits.filter((_, index) => cards[index]?.numbers.length !== 1);
  return cards.map((card, index) => {
    if (!card) {
      return [];
    }
    return card.numbers.length === 1
      ? [suits[index]!]
      : rest.splice(0, card.numbers.length);
  });
}

function moveSuits(
  piles: SuitPiles,
  event: Make24WorldEvent,
): SuitPiles | null {
  if (event.type !== "merged" && event.type !== "undone") {
    return event.type === "restarted" ? null : piles;
  }
  const { firstIndex, secondIndex, first } = event;
  const merged = [...(piles[firstIndex] ?? []), ...(piles[secondIndex] ?? [])];
  return piles.map((pile, index) => {
    if (index === firstIndex) {
      return event.type === "merged"
        ? []
        : merged.slice(0, first.numbers.length);
    }
    if (index === secondIndex) {
      return event.type === "merged"
        ? merged
        : merged.slice(first.numbers.length);
    }
    return pile;
  });
}

/** 数が同じ札もあるので、どの札を使ったかはスートで追う。 */
export function useSuits(
  cards: Cards,
  event: Make24WorldEvent | null,
): SuitPiles {
  const eventId = event?.id ?? null;
  const [tracked, setTracked] = useState(() => ({
    eventId,
    piles: dealSuits(cards),
  }));
  let { piles } = tracked;
  if (tracked.eventId !== eventId) {
    piles = (event && moveSuits(piles, event)) ?? dealSuits(cards);
    setTracked({ eventId, piles });
  }
  const matches = cards.every(
    (card, index) => (card?.numbers.length ?? 0) === piles[index]?.length,
  );
  return matches ? piles : dealSuits(cards);
}
