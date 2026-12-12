/** 1マスの海が墨から水に変わる時間。 */
export const NURIKABE_CLEAR_WAVE_DURATION_MS = 420;
/** 1マスの海が最も明るく光る所。変わる時間に対する割合。 */
export const NURIKABE_CLEAR_WAVE_PEAK_OFFSET = 0.45;

/** 1マス進む間合いの上限。広い盤でも、波が渡り切るまでを `CLEAR_WAVE_SPREAD_MAX_MS` に収める。 */
const CLEAR_WAVE_STAGGER_MAX_MS = 70;
const CLEAR_WAVE_SPREAD_MAX_MS = 1_100;

/** 波が1マス進む間合い。`lastStep` は起点から最も遠い海のマスの順番。 */
export function getNurikabeClearWaveStaggerMs(lastStep: number): number {
  return Math.min(
    CLEAR_WAVE_STAGGER_MAX_MS,
    CLEAR_WAVE_SPREAD_MAX_MS / Math.max(1, lastStep),
  );
}

/** 順番が `step` の海のマスが最も明るく光るまで。 */
export function getNurikabeClearWavePeakDelayMs(
  step: number,
  lastStep: number,
): number {
  return (
    step * getNurikabeClearWaveStaggerMs(lastStep) +
    NURIKABE_CLEAR_WAVE_DURATION_MS * NURIKABE_CLEAR_WAVE_PEAK_OFFSET
  );
}
