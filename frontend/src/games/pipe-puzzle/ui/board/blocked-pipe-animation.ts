import { MOTION_EASING, playRejectionShake } from "@/lib/motion";

const SHAKE_MS = 220;
const LOCK_FLASH_MS = 400;

/** 右へ回りかけて、留め具に止められて戻る。 */
const shakeKeyframes: Keyframe[] = [
  { rotate: "0deg" },
  { rotate: "9deg", offset: 0.3 },
  { rotate: "-3deg", offset: 0.65 },
  { rotate: "0deg" },
];

const lockFlashKeyframes: Keyframe[] = [
  { color: "var(--play-wrong)" },
  { color: "var(--play-wrong)" },
];

/** 動きを減らす設定では、留め具の色だけを替える。 */
export function animateBlockedPipe(
  pipe: Element | null | undefined,
  lock: Element | null | undefined,
): readonly Animation[] {
  const shake = playRejectionShake(pipe, shakeKeyframes, {
    durationMs: SHAKE_MS,
    easing: MOTION_EASING.standard,
  });
  const flash = lock?.animate?.(lockFlashKeyframes, {
    duration: LOCK_FLASH_MS,
  });
  return [shake, flash].filter((animation) => animation != null);
}
