/** 約分し、分母を正にした有理数。0 は `0/1` で表す。 */
export type Make24Rational = {
  numerator: number;
  denominator: number;
};

function findGreatestCommonDivisor(left: number, right: number): number {
  let divisor = Math.abs(left);
  let remainder = Math.abs(right);
  while (remainder !== 0) {
    [divisor, remainder] = [remainder, divisor % remainder];
  }
  return divisor;
}

export function createMake24Rational(
  numerator: number,
  denominator = 1,
): Make24Rational {
  if (denominator === 0) {
    throw new RangeError("Make 24 rational must not have a zero denominator");
  }
  if (numerator === 0) {
    return { numerator: 0, denominator: 1 };
  }
  const divisor =
    findGreatestCommonDivisor(numerator, denominator) * Math.sign(denominator);
  return {
    numerator: numerator / divisor,
    denominator: denominator / divisor,
  };
}

export function isSameMake24Rational(
  left: Make24Rational,
  right: Make24Rational,
): boolean {
  return (
    left.numerator === right.numerator && left.denominator === right.denominator
  );
}

/** 1行に書いた数。割り切れない数は「1/2」のように書く。 */
export function formatMake24Rational({
  numerator,
  denominator,
}: Make24Rational): string {
  const sign = numerator < 0 ? "−" : "";
  const magnitude = Math.abs(numerator);
  return denominator === 1
    ? `${sign}${magnitude}`
    : `${sign}${magnitude}/${denominator}`;
}
