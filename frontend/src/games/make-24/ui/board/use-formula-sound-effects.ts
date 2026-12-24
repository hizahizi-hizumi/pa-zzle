import clearedGoldSoundUrl from "@/games/make-24/assets/sounds/cleared-gold.flac";
import clearedPourSoundUrl from "@/games/make-24/assets/sounds/cleared-pour.flac";
import repelledSoundUrl from "@/games/make-24/assets/sounds/repelled.flac";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import { defineSoundEffect, playSound } from "@/lib/audio/sound-effects";

const refusedSound = defineSoundEffect(repelledSoundUrl);
const risingSound = defineSoundEffect(clearedPourSoundUrl);
const finishedSound = defineSoundEffect(clearedGoldSoundUrl);

const formulaSounds = [refusedSound, risingSound, finishedSound];

const RISING_NOTE_INTERVAL_MS = 110;
/** ソ・ド・ミと上がり、仕上げの和音へつなぐ。 */
const risingSemitones = [0, 5, 9] as const;

function playClearSound() {
  for (const [note, semitones] of risingSemitones.entries()) {
    playSound(risingSound, {
      delayMs: note * RISING_NOTE_INTERVAL_MS,
      playbackRate: 2 ** (semitones / 12),
    });
  }
  playSound(finishedSound, {
    delayMs: risingSemitones.length * RISING_NOTE_INTERVAL_MS,
  });
}

export function useFormulaSoundEffects(
  operation: Make24FormulaOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(formulaSounds);
  useOperationSound(operation, ({ type }) => {
    if (type === "refused") {
      playSound(refusedSound);
    }
  });
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound() {
      playSound(finishedSound);
    },
  });
}
