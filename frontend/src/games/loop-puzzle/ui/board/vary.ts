/** 並べた物を機械的に見せないための、番号から決まる 0 以上 1 未満の値。描き直しても変わらない。 */
export function vary(index: number, salt: number): number {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43_758.5453;
  return value - Math.floor(value);
}
