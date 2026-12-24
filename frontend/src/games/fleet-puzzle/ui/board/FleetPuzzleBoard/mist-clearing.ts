/** 数字を押したときに、行や列の霧が、数字の側のマスから順に晴れる時間。 */
export const MIST_CLEARING_DURATION_MS = 260;
export const MIST_CLEARING_INTERVAL_MS = 28;

/** 数字から `order` 番目（0 から）のマスの霧が、晴れ終える時刻。 */
export function getMistClearedMs(order: number): number {
  return order * MIST_CLEARING_INTERVAL_MS + MIST_CLEARING_DURATION_MS;
}
