import type { CSSProperties } from "react";

import { tableColors } from "@/games/make-24/ui/worlds/world-f/table-colors";

export type Suit = "spade" | "heart" | "diamond" | "club";

export const suitPaths: Record<Suit, string> = {
  spade:
    "M10 1C14 5.5 18.5 8 18.5 11.8C18.5 14.4 16.6 15.8 14.6 15.8C13 15.8 11.8 15 11 13.8C11.2 16 12 17.8 13.4 19H6.6C8 17.8 8.8 16 9 13.8C8.2 15 7 15.8 5.4 15.8C3.4 15.8 1.5 14.4 1.5 11.8C1.5 8 6 5.5 10 1Z",
  heart:
    "M10 18.4C4 13.4 1 10.2 1 6.4C1 3.6 3.2 1.8 5.6 1.8C7.6 1.8 9.2 3 10 4.8C10.8 3 12.4 1.8 14.4 1.8C16.8 1.8 19 3.6 19 6.4C19 10.2 16 13.4 10 18.4Z",
  diamond:
    "M10 .8C11.8 4 14.2 7.2 17 10C14.2 12.8 11.8 16 10 19.2C8.2 16 5.8 12.8 3 10C5.8 7.2 8.2 4 10 .8Z",
  club: "M10 1A4.4 4.4 0 0 1 13.4 8.2A4.4 4.4 0 1 1 11 13.6C11.2 16 12 17.8 13.4 19H6.6C8 17.8 8.8 16 9 13.6A4.4 4.4 0 1 1 6.6 8.2A4.4 4.4 0 0 1 10 1Z",
};

export function getSuitColor(suit: Suit): string {
  return suit === "heart" || suit === "diamond"
    ? tableColors.printRed
    : tableColors.print;
}

export function SuitPip({ suit, style }: { suit: Suit; style: CSSProperties }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="block" style={style}>
      <path d={suitPaths[suit]} fill={getSuitColor(suit)} />
    </svg>
  );
}
