import {
  canStackSolitaireCard,
  createSolitaireCard,
  SOLITAIRE_CARD_COUNT,
  type SolitaireCard,
  type SolitaireSuit,
  solitaireSuits,
} from "@/games/solitaire/puzzle/card";

export const SOLITAIRE_COLUMN_COUNT = 7;

export type SolitaireColumn = readonly SolitaireCard[];

export type SolitaireFoundations = Readonly<Record<SolitaireSuit, number>>;

export type SolitaireState = {
  columns: readonly SolitaireColumn[];
  stock: readonly SolitaireCard[];
  waste: readonly SolitaireCard[];
  foundations: SolitaireFoundations;
};

export const emptySolitaireFoundations: SolitaireFoundations = {
  spades: 0,
  hearts: 0,
  diamonds: 0,
  clubs: 0,
};

export function createSolitaireInitialState(
  columns: readonly SolitaireColumn[],
  stock: readonly SolitaireCard[],
): SolitaireState {
  return {
    columns,
    stock,
    waste: [],
    foundations: emptySolitaireFoundations,
  };
}

export function countSolitaireFoundationCards(
  foundations: SolitaireFoundations,
): number {
  return solitaireSuits.reduce((count, suit) => count + foundations[suit], 0);
}

export function isSolitaireCleared(state: SolitaireState): boolean {
  return (
    countSolitaireFoundationCards(state.foundations) === SOLITAIRE_CARD_COUNT
  );
}

export function getSolitaireFoundationTop(
  foundations: SolitaireFoundations,
  suit: SolitaireSuit,
): SolitaireCard | null {
  const rank = foundations[suit];
  return rank === 0 ? null : createSolitaireCard(suit, rank);
}

export function findSolitaireRunStart(column: SolitaireColumn): number {
  let start = column.length - 1;
  while (
    start > 0 &&
    canStackSolitaireCard(column[start]!, column[start - 1]!)
  ) {
    start -= 1;
  }
  return Math.max(start, 0);
}

function isSameCardList(
  left: readonly SolitaireCard[],
  right: readonly SolitaireCard[],
): boolean {
  return (
    left === right ||
    (left.length === right.length &&
      left.every((card, index) => card === right[index]))
  );
}

export function isSameSolitaireState(
  left: SolitaireState,
  right: SolitaireState,
): boolean {
  return (
    left.columns.length === right.columns.length &&
    left.columns.every((column, index) =>
      isSameCardList(column, right.columns[index]!),
    ) &&
    isSameCardList(left.stock, right.stock) &&
    isSameCardList(left.waste, right.waste) &&
    solitaireSuits.every(
      (suit) => left.foundations[suit] === right.foundations[suit],
    )
  );
}
