import {
  isRedSolitaireSuit,
  type SolitaireSuit,
} from "@/games/solitaire/puzzle/card";

export const solitaireTone = {
  cardFace: "#fbfaf6",
  cardEdge: "#c3cac4",
  red: "#c4223a",
  black: "#1c2229",
  cardBack: "#2f5f86",
  cardBackStripe: "#4b7ca5",
  selection: "#e0a400",
} as const;

export function getSolitaireSuitColor(suit: SolitaireSuit): string {
  return isRedSolitaireSuit(suit) ? solitaireTone.red : solitaireTone.black;
}

export const solitaireToneClassNames = {
  ground: "bg-[#8fbf9f] dark:bg-[#183a29]",
  emptySlot:
    "bg-[#0f3a22]/12 text-[#0f3a22]/45 dark:bg-white/5 dark:text-white/35",
  emptySlotEdge:
    "shadow-[inset_0_0_0_1px_rgb(15_58_34/0.3)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]",
} as const;
