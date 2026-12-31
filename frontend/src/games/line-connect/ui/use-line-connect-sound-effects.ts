import blockedSoundUrl from "@/games/line-connect/assets/sounds/blocked.flac";
import clearFinishSoundUrl from "@/games/line-connect/assets/sounds/clear-finish.flac";
import threadCutSoundUrl from "@/games/line-connect/assets/sounds/thread-cut.flac";
import threadDrawnSoundUrl from "@/games/line-connect/assets/sounds/thread-drawn.flac";
import threadPulledSoundUrl from "@/games/line-connect/assets/sounds/thread-pulled.flac";
import threadTiedSoundUrl from "@/games/line-connect/assets/sounds/thread-tied.flac";
import type { LineConnectPlayNotice } from "@/games/line-connect/play/use-line-connect-play";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const threadDrawnSound = defineSoundEffect(threadDrawnSoundUrl);
const threadPulledSound = defineSoundEffect(threadPulledSoundUrl);
const threadCutSound = defineSoundEffect(threadCutSoundUrl);
const threadTiedSound = defineSoundEffect(threadTiedSoundUrl);
const blockedSound = defineSoundEffect(blockedSoundUrl);
const clearFinishSound = defineSoundEffect(clearFinishSoundUrl);

const lineConnectSounds: readonly SoundEffect[] = [
  threadDrawnSound,
  threadPulledSound,
  threadCutSound,
  threadTiedSound,
  blockedSound,
  clearFinishSound,
];

/** 動きを減らす設定では、先端が寄るだけの知らせは画面に出ない。 */
function isBlockedWithoutVisibleChange({
  reason,
}: Extract<LineConnectPlayNotice, { change: "blocked" }>): boolean {
  return (
    prefersReducedMotion() &&
    (reason === "outside-board" || reason === "own-line")
  );
}

function playNoticeSound(notice: LineConnectPlayNotice) {
  switch (notice.change) {
    case "extended":
    case "basted":
      playSound(threadDrawnSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "shortened":
    case "unbasted":
      playSound(threadPulledSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "cut":
      playSound(threadCutSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "connected":
      playSound(threadTiedSound);
      return;
    case "blocked":
      if (!isBlockedWithoutVisibleChange(notice)) {
        playSound(blockedSound);
      }
      return;
    case "undone":
      return;
  }
}

export function useLineConnectSoundEffects(
  notice: LineConnectPlayNotice | null,
  progress: GameProgress,
): void {
  usePrepareSoundEffects(lineConnectSounds);
  useOperationSound(notice, playNoticeSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearFinishSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      playReducedMotionClearSound() {
        playSound(clearFinishSound);
      },
    },
  );
}
