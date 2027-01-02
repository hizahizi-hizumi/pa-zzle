/**
 * `whole + root√2` の長さ。ピースを45度回すと √2 倍の長さが混ざるので、小数の誤差を持ち込まずに比べられるよう整数の組で持つ。
 * 1 は、いちばん小さい三角形の短い辺の 1/√2。
 */
export type ExactLength = Readonly<{ whole: number; root: number }>;

// -0 のまま残すと、保存して読み戻した値と等しくならない。
export function createExactLength(whole: number, root: number): ExactLength {
  return { whole: whole + 0, root: root + 0 };
}

export const ZERO_LENGTH = createExactLength(0, 0);

export function addLengths(
  first: ExactLength,
  second: ExactLength,
): ExactLength {
  return createExactLength(
    first.whole + second.whole,
    first.root + second.root,
  );
}

export function subtractLengths(
  first: ExactLength,
  second: ExactLength,
): ExactLength {
  return createExactLength(
    first.whole - second.whole,
    first.root - second.root,
  );
}

export function multiplyLengths(
  first: ExactLength,
  second: ExactLength,
): ExactLength {
  return createExactLength(
    first.whole * second.whole + 2 * first.root * second.root,
    first.whole * second.root + first.root * second.whole,
  );
}

export function divideLengthByRootTwo({
  whole,
  root,
}: ExactLength): ExactLength {
  if (whole % 2 !== 0) {
    throw new RangeError("Length divided by √2 must stay exact");
  }
  return createExactLength(root, whole / 2);
}

export function getLengthSign({ whole, root }: ExactLength): -1 | 0 | 1 {
  const wholeSign = Math.sign(whole);
  const rootSign = Math.sign(root);
  if (wholeSign === rootSign || rootSign === 0) {
    return wholeSign as -1 | 0 | 1;
  }
  if (wholeSign === 0) {
    return rootSign as -1 | 0 | 1;
  }
  return (whole * whole > 2 * root * root ? wholeSign : rootSign) as -1 | 1;
}

export function compareLengths(
  first: ExactLength,
  second: ExactLength,
): -1 | 0 | 1 {
  return getLengthSign(subtractLengths(first, second));
}

export function toDecimalLength({ whole, root }: ExactLength): number {
  return whole + root * Math.SQRT2;
}
