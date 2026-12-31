import clearedFinishSoundUrl from "@/games/magic-square/assets/sounds/cleared-finish.flac";
import memoErasedSoundUrl from "@/games/magic-square/assets/sounds/memo-erased.flac";
import memoWrittenSoundUrl from "@/games/magic-square/assets/sounds/memo-written.flac";
import placedSoundUrl from "@/games/magic-square/assets/sounds/placed.flac";
import rejectedSoundUrl from "@/games/magic-square/assets/sounds/rejected.flac";
import removedSoundUrl from "@/games/magic-square/assets/sounds/removed.flac";
import type { MagicSquareOperation } from "@/games/magic-square/play/use-magic-square-play";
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

const placedSound = defineSoundEffect(placedSoundUrl);

const removedSound = defineSoundEffect(removedSoundUrl);

const rejectedSound = defineSoundEffect(rejectedSoundUrl);

const memoWrittenSound = defineSoundEffect(memoWrittenSoundUrl);

const memoErasedSound = defineSoundEffect(memoErasedSoundUrl);

const clearedFinishSound = defineSoundEffect(clearedFinishSoundUrl);

const magicSquareSounds: readonly SoundEffect[] = [
  placedSound,
  removedSound,
  rejectedSound,
  memoWrittenSound,
  memoErasedSound,
  clearedFinishSound,
];

function playOperationSound(operation: MagicSquareOperation) {
  switch (operation.type) {
    case "placed":
      playSound(placedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "removed":
      playSound(removedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "memo-written":
      playSound(memoWrittenSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "memo-erased":
      playSound(memoErasedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "rejected":
      if (!prefersReducedMotion()) {
        playSound(rejectedSound);
      }
      return;
  }
}

export function useMagicSquareSoundEffects(
  operation: MagicSquareOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(magicSquareSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedFinishSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      // 動きを減らす設定では、はじめから最後の姿を見せるので、待たずに鳴らす。
      playReducedMotionClearSound() {
        playSound(clearedFinishSound);
      },
    },
  );
}
