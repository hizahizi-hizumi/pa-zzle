import {
  getSolitaireCardRank,
  getSolitaireCardSuit,
  type SolitaireCard,
  type SolitaireSuit,
} from "@/games/solitaire/puzzle/card";

export const solitaireSuitSymbols = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
} as const satisfies Record<SolitaireSuit, string>;

const rankTexts: Readonly<Record<number, string>> = {
  1: "A",
  11: "J",
  12: "Q",
  13: "K",
};

export function formatSolitaireRank(card: SolitaireCard): string {
  const rank = getSolitaireCardRank(card);
  return rankTexts[rank] ?? String(rank);
}

export function formatSolitaireCardName(card: SolitaireCard): string {
  return `${solitaireSuitSymbols[getSolitaireCardSuit(card)]}${formatSolitaireRank(card)}`;
}

export function formatSolitaireCardFace(card: SolitaireCard): string {
  return `${formatSolitaireRank(card)}${solitaireSuitSymbols[getSolitaireCardSuit(card)]}`;
}
