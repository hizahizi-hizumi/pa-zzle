import {
  listRemainingMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  createMake24Rational,
  isSameMake24Rational,
} from "@/games/make-24/puzzle/rational";

export const MAKE_24_TARGET = 24;

const target = createMake24Rational(MAKE_24_TARGET);

export function isLastMake24CardLeft(cards: Make24Cards): boolean {
  return listRemainingMake24Cards(cards).length === 1;
}

export function isMake24Solved(cards: Make24Cards): boolean {
  const [card] = listRemainingMake24Cards(cards);
  return (
    card !== undefined &&
    isLastMake24CardLeft(cards) &&
    isSameMake24Rational(card.value, target)
  );
}
