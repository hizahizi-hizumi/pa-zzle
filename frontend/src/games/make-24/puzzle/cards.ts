import type { Make24Expression } from "@/games/make-24/puzzle/expression";
import {
  createMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";

export const MAKE_24_CARD_COUNT = 4;

export type Make24Card = {
  value: Make24Rational;
  expression: Make24Expression;
};

/** 札の置き場所の並び。合わせて札が無くなった場所は `null` にする。 */
export type Make24Cards = readonly (Make24Card | null)[];

export function createMake24Card(number: number): Make24Card {
  return {
    value: createMake24Rational(number),
    expression: { kind: "number", value: number },
  };
}

export function createMake24Cards(numbers: readonly number[]): Make24Cards {
  return numbers.map(createMake24Card);
}

export function listRemainingMake24Cards(cards: Make24Cards): Make24Card[] {
  return cards.filter((card) => card !== null);
}
