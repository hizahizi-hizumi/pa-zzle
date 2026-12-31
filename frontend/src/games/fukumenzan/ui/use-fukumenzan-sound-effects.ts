import clearedChordSoundUrl from "@/games/fukumenzan/assets/sounds/cleared-chord.flac";
import erasedSoundUrl from "@/games/fukumenzan/assets/sounds/erased.flac";
import placedSoundUrl from "@/games/fukumenzan/assets/sounds/placed.flac";
import returnedSoundUrl from "@/games/fukumenzan/assets/sounds/returned.flac";
import writtenSoundUrl from "@/games/fukumenzan/assets/sounds/written.flac";
import type { FukumenzanOperation } from "@/games/fukumenzan/play/fukumenzan-play-state";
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

const operationSounds = {
  placed: defineSoundEffect(placedSoundUrl),
  written: defineSoundEffect(writtenSoundUrl),
  erased: defineSoundEffect(erasedSoundUrl),
  returned: defineSoundEffect(returnedSoundUrl),
} as const satisfies Record<FukumenzanOperation["type"], SoundEffect>;

const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const fukumenzanSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearedChordSound,
];

function playOperationSound(operation: FukumenzanOperation): void {
  playSound(operationSounds[operation.type], {
    variation: REPEATED_SOUND_VARIATION,
  });
}

export function useFukumenzanSoundEffects(
  operation: FukumenzanOperation | null,
  progress: GameProgress,
): void {
  usePrepareSoundEffects(fukumenzanSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedChordSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      // 動きを減らす設定では、はじめから最後の姿を見せるので、待たずに鳴らす。
      playReducedMotionClearSound() {
        playSound(clearedChordSound);
      },
    },
  );
}
