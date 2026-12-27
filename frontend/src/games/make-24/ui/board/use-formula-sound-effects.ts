import clearedChordSoundUrl from "@/games/make-24/assets/sounds/cleared-chord.flac";
import clearedRiseSoundUrl from "@/games/make-24/assets/sounds/cleared-rise.flac";
import repelledSoundUrl from "@/games/make-24/assets/sounds/repelled.flac";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import { defineSoundEffect, playSound } from "@/lib/audio/sound-effects";
import { MOTION_DURATION_MS } from "@/lib/motion";

const refusedSound = defineSoundEffect(repelledSoundUrl);
const clearedRiseSound = defineSoundEffect(clearedRiseSoundUrl);
const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const formulaSounds = [refusedSound, clearedRiseSound, clearedChordSound];

/** ボタンが消えて、「= 24」が大きくなり始めるまで。 */
const TARGET_GROWTH_DELAY_MS = MOTION_DURATION_MS.fast;
/** 「= 24」が、ほぼ大きくなり切るまで。 */
const TARGET_GROWTH_MS = 200;

function playClearSound() {
  playSound(clearedRiseSound, { delayMs: TARGET_GROWTH_DELAY_MS });
  playSound(clearedChordSound, {
    delayMs: TARGET_GROWTH_DELAY_MS + TARGET_GROWTH_MS,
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
      playSound(clearedChordSound);
    },
  });
}
