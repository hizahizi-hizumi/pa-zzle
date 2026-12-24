import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearedBeamSoundUrl from "@/games/reflection/assets/sounds/cleared-beam.flac";
import clearedChordSoundUrl from "@/games/reflection/assets/sounds/cleared-chord.flac";
import piecePlacedSoundUrl from "@/games/reflection/assets/sounds/piece-placed.flac";
import type { ReflectionOperation } from "@/games/reflection/play/use-reflection-play";
import {
  CLEAR_LIGHT_DRAW_MS,
  CLEAR_LIGHT_SPREAD_MS,
} from "@/games/reflection/ui/board/clear/ReflectionClearLight";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const piecePlacedSound = defineSoundEffect(piecePlacedSoundUrl);

const clearedBeamSound = defineSoundEffect(clearedBeamSoundUrl);
const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

/** 光が外周を回って広がる間に、仕上げの和音の音を下から上へたどる。 */
const clearedBeamSemitones = [-12, -8, -5, 0, 4] as const;
const CLEARED_BEAM_STEP_MS =
  CLEAR_LIGHT_SPREAD_MS / (clearedBeamSemitones.length - 1);

const reflectionSounds: readonly SoundEffect[] = [
  piecePlacedSound,
  clearedBeamSound,
  clearedChordSound,
];

function playPiecePlacedSound() {
  playSound(piecePlacedSound, { variation: REPEATED_SOUND_VARIATION });
}

function playClearSound() {
  clearedBeamSemitones.forEach((semitones, step) => {
    playSound(clearedBeamSound, {
      delayMs: step * CLEARED_BEAM_STEP_MS,
      playbackRate: 2 ** (semitones / 12),
    });
  });
  playSound(clearedChordSound, {
    delayMs: CLEAR_LIGHT_SPREAD_MS + CLEAR_LIGHT_DRAW_MS,
  });
}

function playReducedMotionClearSound() {
  playSound(clearedChordSound);
}

export function useReflectionSoundEffects(
  operation: ReflectionOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(reflectionSounds);
  useOperationSound(operation, playPiecePlacedSound);
  useClearSound(progress, playClearSound, { playReducedMotionClearSound });
}
