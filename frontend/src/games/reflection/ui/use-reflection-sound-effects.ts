import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearSoundUrl from "@/games/reflection/assets/sounds/cleared-chord.flac";
import piecePlacedSoundUrl from "@/games/reflection/assets/sounds/piece-placed.flac";
import type { ReflectionOperation } from "@/games/reflection/play/use-reflection-play";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const piecePlacedSound = defineSoundEffect(piecePlacedSoundUrl);

const clearSound = defineSoundEffect(clearSoundUrl);

const reflectionSounds: readonly SoundEffect[] = [piecePlacedSound, clearSound];

function playPiecePlacedSound() {
  playSound(piecePlacedSound, { variation: REPEATED_SOUND_VARIATION });
}

function playReducedMotionClearSound() {
  playSound(clearSound);
}

export function useReflectionSoundEffects(
  operation: ReflectionOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(reflectionSounds);
  useOperationSound(operation, playPiecePlacedSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearSound, { delayMs: CLEAR_LEAD_MS });
    },
    { playReducedMotionClearSound },
  );
}
