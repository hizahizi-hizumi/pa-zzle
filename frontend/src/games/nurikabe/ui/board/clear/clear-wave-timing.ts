export const NURIKABE_CLEAR_WAVE_DURATION_MS = 420;
export const NURIKABE_CLEAR_WAVE_PEAK_OFFSET = 0.45;

const CLEAR_WAVE_STAGGER_MAX_MS = 70;
const CLEAR_WAVE_SPREAD_MAX_MS = 1_100;

export function getNurikabeClearWaveStaggerMs(lastStep: number): number {
  return Math.min(
    CLEAR_WAVE_STAGGER_MAX_MS,
    CLEAR_WAVE_SPREAD_MAX_MS / Math.max(1, lastStep),
  );
}

export function getNurikabeClearWavePeakDelayMs(
  step: number,
  lastStep: number,
): number {
  return (
    step * getNurikabeClearWaveStaggerMs(lastStep) +
    NURIKABE_CLEAR_WAVE_DURATION_MS * NURIKABE_CLEAR_WAVE_PEAK_OFFSET
  );
}
