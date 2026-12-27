import {
  createMake24Rational,
  isSameMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";

export const MAKE_24_CARD_COUNT = 4;
export const MAKE_24_TARGET = 24;

const target = createMake24Rational(MAKE_24_TARGET);

export function isMake24TargetValue(value: Make24Rational): boolean {
  return isSameMake24Rational(value, target);
}
