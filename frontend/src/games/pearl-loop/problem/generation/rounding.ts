/** 端数がちょうど半分のときは偶数へ丸める。輪の内側と残す真珠の目安の数が、調査コードと同じになる。 */
export function roundHalfToEven(value: number): number {
  const floor = Math.floor(value);
  if (value - floor !== 0.5) {
    return Math.round(value);
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

/** 割合を小数第3位まで丸める。難易度の境目は、この値と比べる前提で置いてある。 */
export function roundRatio(value: number): number {
  // 小数第4位がちょうど 5 になる2進数は、16 倍すると奇数になるものだけ。
  const isTie = Math.abs((value * 16) % 2) === 1;
  return isTie
    ? roundHalfToEven(value * 1000) / 1000
    : Number(value.toFixed(3));
}
