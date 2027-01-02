import blockedSoundUrl from "@/games/parking-jam/assets/sounds/blocked.flac";
import clearedSoundUrl from "@/games/parking-jam/assets/sounds/cleared.flac";
import exitedSoundUrl from "@/games/parking-jam/assets/sounds/exited.flac";
import type { ParkingJamOperation } from "@/games/parking-jam/play/use-parking-jam-play";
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
import { prefersReducedMotion, REFUSAL_NUDGE_PEAK_MS } from "@/lib/motion";

const blockedSound = defineSoundEffect(blockedSoundUrl);

const exitedSound = defineSoundEffect(exitedSoundUrl);

const clearedSound = defineSoundEffect(clearedSoundUrl);

const parkingJamSounds: readonly SoundEffect[] = [
  blockedSound,
  exitedSound,
  clearedSound,
];

/** 動きを減らす設定では、音も待たずに鳴らす。 */
function getMotionDelayMs(delayMs: number): number {
  return prefersReducedMotion() ? 0 : delayMs;
}

function playOperationSound(operation: ParkingJamOperation) {
  switch (operation.type) {
    case "blocked":
      playSound(blockedSound, {
        delayMs: getMotionDelayMs(REFUSAL_NUDGE_PEAK_MS),
      });
      return;
    case "exited":
      playSound(exitedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
  }
}

function playClearSound() {
  playSound(clearedSound, {
    delayMs: getMotionDelayMs(CLEAR_LEAD_MS),
  });
}

export function useParkingJamSoundEffects(
  operation: ParkingJamOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(parkingJamSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound);
}
