import blockedSoundUrl from "@/games/parking-jam/assets/sounds/blocked.flac";
import clearedSoundUrl from "@/games/parking-jam/assets/sounds/cleared.flac";
import exitedSoundUrl from "@/games/parking-jam/assets/sounds/exited.flac";
import type { ParkingJamOperation } from "@/games/parking-jam/play/use-parking-jam-play";
import type { GameProgress } from "@/games/play";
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

const BLOCKED_IMPACT_MS = 80;
const EXIT_DURATION_MS = 520;

const blockedSound = defineSoundEffect(blockedSoundUrl);

const exitedSound = defineSoundEffect(exitedSoundUrl);

const clearedSound = defineSoundEffect(clearedSoundUrl);

const CLEAR_SOUND_DELAY_MS = EXIT_DURATION_MS * 0.4;

const parkingJamSounds: readonly SoundEffect[] = [
  blockedSound,
  exitedSound,
  clearedSound,
];

function getMotionDelayMs(delayMs: number): number {
  return prefersReducedMotion() ? 0 : delayMs;
}

function playOperationSound(operation: ParkingJamOperation) {
  switch (operation.type) {
    case "blocked":
      playSound(blockedSound, {
        delayMs: getMotionDelayMs(BLOCKED_IMPACT_MS),
      });
      return;
    case "exited":
      playSound(exitedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
  }
}

function playClearSound() {
  playSound(clearedSound, {
    delayMs: getMotionDelayMs(CLEAR_SOUND_DELAY_MS),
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
