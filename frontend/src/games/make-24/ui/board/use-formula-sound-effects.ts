import clearedChordSoundUrl from "@/games/make-24/assets/sounds/cleared-chord.flac";
import repelledSoundUrl from "@/games/make-24/assets/sounds/repelled.flac";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import { defineSoundEffect, playSound } from "@/lib/audio/sound-effects";

const refusedSound = defineSoundEffect(repelledSoundUrl);
const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const formulaSounds = [refusedSound, clearedChordSound];

function playClearSound() {
  playSound(clearedChordSound, { delayMs: CLEAR_LEAD_MS });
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
    // 動きを減らす設定では、はじめから最後の姿を見せるので、待たずに鳴らす。
    playReducedMotionClearSound() {
      playSound(clearedChordSound);
    },
  });
}
