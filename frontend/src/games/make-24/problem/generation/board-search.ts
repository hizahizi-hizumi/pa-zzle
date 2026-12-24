import {
  calculateMake24Operation,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import {
  createMake24Rational,
  isSameMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";

/** 残っている数。小さい順に並べ、元の並びは区別しない。 */
export type Make24Board = readonly Make24Rational[];

const target = createMake24Rational(MAKE_24_TARGET);

function toNumber({ numerator, denominator }: Make24Rational): number {
  return numerator / denominator;
}

export function getMake24BoardKey(board: Make24Board): string {
  return board
    .map(({ numerator, denominator }) => `${numerator}/${denominator}`)
    .join();
}

export function createMake24Board(numbers: readonly number[]): Make24Board {
  return numbers.map((number) => createMake24Rational(number));
}

/** 選べる計算（左の数・記号・右の数）ごとの、2つの数を1つにまとめた後の残りの数。 */
export function listMake24Moves(board: Make24Board): Make24Board[] {
  return board.flatMap((first, firstIndex) =>
    board.flatMap((second, secondIndex) => {
      if (firstIndex === secondIndex) {
        return [];
      }
      const rest = board.filter(
        (_, index) => index !== firstIndex && index !== secondIndex,
      );
      return make24Operators.flatMap((operator) => {
        const value = calculateMake24Operation(first, operator, second);
        return value
          ? [
              [...rest, value].sort(
                (left, right) => toNumber(left) - toNumber(right),
              ),
            ]
          : [];
      });
    }),
  );
}

/** 1手で行ける盤面。残る数が同じ手は1つにまとめる。 */
export function listMake24NextBoards(board: Make24Board): Make24Board[] {
  return [
    ...new Map(
      listMake24Moves(board).map((next) => [getMake24BoardKey(next), next]),
    ).values(),
  ];
}

export function canReachMake24Target(board: Make24Board): boolean {
  const [last, other] = board;
  return last && !other
    ? isSameMake24Rational(last, target)
    : listMake24Moves(board).some(canReachMake24Target);
}
