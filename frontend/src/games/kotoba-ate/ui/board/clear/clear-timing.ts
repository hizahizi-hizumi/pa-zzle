import type { KotobaAteClearPart } from "@/games/kotoba-ate/ui/board/clear/clear-parts";

type ClearPartMotion = {
  delayMs: number;
  durationMs: number;
  keyframes: Keyframe[];
};

const leaving: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];
const appearing: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

export const CLEAR_SPELLING_START_MS = 550;

export const clearPartMotions = {
  surroundings: { delayMs: 0, durationMs: 400, keyframes: leaving },
  kana: { delayMs: 450, durationMs: 350, keyframes: leaving },
  spelling: {
    delayMs: CLEAR_SPELLING_START_MS,
    durationMs: 450,
    keyframes: appearing,
  },
  reading: { delayMs: 800, durationMs: 450, keyframes: appearing },
} as const satisfies Record<KotobaAteClearPart, ClearPartMotion>;

/** 漢字と読みが出そろってから、読み終えるまでの時間。 */
export const CLEAR_READ_MS = 1_350;

/** 動かさずに見せるときに、当たった言葉を読み終えるまでの時間。 */
export const CLEAR_STILL_READ_MS = 2_600;
