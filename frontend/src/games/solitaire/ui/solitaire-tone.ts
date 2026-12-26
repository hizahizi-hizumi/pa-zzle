import {
  isRedSolitaireSuit,
  type SolitaireSuit,
} from "@/games/solitaire/puzzle/card";

export const solitaireTone = {
  red: "#b8323f",
  black: "var(--play-given)",
  cardBack:
    "color-mix(in oklab, var(--play-ground-color) 35%, var(--play-line-color))",
  heldCardShadow:
    "color-mix(in oklab, transparent 60%, var(--play-line-color))",
} as const;

export function getSolitaireSuitColor(suit: SolitaireSuit): string {
  return isRedSolitaireSuit(suit) ? solitaireTone.red : solitaireTone.black;
}

export const solitaireToneClassNames = {
  slotSuitMark:
    "text-[color-mix(in_oklab,var(--play-ground-color)_18%,var(--play-line-color))]",
  stockRecycleMark: "text-play-given",
} as const;
