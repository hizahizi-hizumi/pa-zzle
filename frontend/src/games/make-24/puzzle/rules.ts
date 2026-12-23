import {
  listRemainingMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  createMake24Rational,
  isSameMake24Rational,
} from "@/games/make-24/puzzle/rational";

const target = createMake24Rational(24);

export function isMake24Solved(cards: Make24Cards): boolean {
  const [card, ...others] = listRemainingMake24Cards(cards);
  return (
    card !== undefined &&
    others.length === 0 &&
    isSameMake24Rational(card.value, target)
  );
}
