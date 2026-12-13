import type { TsumeShogiSquare } from "@/games/tsume-shogi/puzzle/position";

export const CLEAR_START_DELAY_MS = 200;
export const CLEAR_WAVE_STAGGER_MS = 60;
export const CLEAR_WAVE_DURATION_MS = 420;
export const CLEAR_KING_DURATION_MS = 620;
export const CLEAR_SETTLE_MS = 300;

export type TsumeShogiClearWaveSquare = {
  square: TsumeShogiSquare;
  matedKing: boolean;
};

export type TsumeShogiClearWaveStep = {
  square: TsumeShogiSquare;
  matedKing: boolean;
  delayMs: number;
  durationMs: number;
};

export type TsumeShogiClearWavePlan = {
  steps: TsumeShogiClearWaveStep[];
  /** 演出を始めてから、詰み上がりを見せ終えるまで。動きを減らす設定でも、この間だけ詰み上がりを見せる。 */
  totalMs: number;
};

function distance(a: TsumeShogiSquare, b: TsumeShogiSquare): number {
  return Math.max(Math.abs(a.file - b.file), Math.abs(a.rank - b.rank));
}

const BOARD_SIZE = 9;

export function measureTsumeShogiClearWaveReach(
  king: TsumeShogiSquare,
): number {
  return Math.max(
    king.file - 1,
    BOARD_SIZE - king.file,
    king.rank - 1,
    BOARD_SIZE - king.rank,
  );
}

export function planTsumeShogiClearWave(
  squares: readonly TsumeShogiClearWaveSquare[],
): TsumeShogiClearWavePlan {
  const king = squares.find((square) => square.matedKing);
  if (!king) {
    return {
      steps: [],
      totalMs: CLEAR_START_DELAY_MS + CLEAR_KING_DURATION_MS + CLEAR_SETTLE_MS,
    };
  }
  const steps = squares
    .map((target) => ({
      square: target.square,
      matedKing: target.matedKing,
      delayMs:
        CLEAR_START_DELAY_MS +
        distance(target.square, king.square) * CLEAR_WAVE_STAGGER_MS,
      durationMs: target.matedKing
        ? CLEAR_KING_DURATION_MS
        : CLEAR_WAVE_DURATION_MS,
    }))
    .sort((a, b) => a.delayMs - b.delayMs);
  const lastEndMs = Math.max(
    ...steps.map((step) => step.delayMs + step.durationMs),
  );
  return { steps, totalMs: lastEndMs + CLEAR_SETTLE_MS };
}
