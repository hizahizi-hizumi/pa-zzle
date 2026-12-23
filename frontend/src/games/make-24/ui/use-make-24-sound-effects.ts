import clearedGoldSoundUrl from "@/games/make-24/assets/sounds/cleared-gold.flac";
import clearedPourSoundUrl from "@/games/make-24/assets/sounds/cleared-pour.flac";
import combinedSoundUrl from "@/games/make-24/assets/sounds/combined.flac";
import repelledSoundUrl from "@/games/make-24/assets/sounds/repelled.flac";
import type { Make24Operation } from "@/games/make-24/play/press";
import {
  CLEAR_GOLD_START_MS,
  CLEAR_POUR_NOTE_COUNT,
  getClearPourNoteMs,
} from "@/games/make-24/ui/board/clear/clear-timing";
import { MERGE_CONTACT_MS } from "@/games/make-24/ui/board/motion/merge-motion";
import { REPEL_CONTACT_MS } from "@/games/make-24/ui/board/motion/refusal-motion";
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

const combinedSound = defineSoundEffect(combinedSoundUrl);
const repelledSound = defineSoundEffect(repelledSoundUrl);
const clearedPourSound = defineSoundEffect(clearedPourSoundUrl);
const clearedGoldSound = defineSoundEffect(clearedGoldSoundUrl);

const make24Sounds: readonly SoundEffect[] = [
  combinedSound,
  repelledSound,
  clearedPourSound,
  clearedGoldSound,
];

/** ソ・ド・ミと上がり、仕上げの和音へつなぐ。 */
const pourSemitones = [0, 5, 9] as const;

function playOperationSound(operation: Make24Operation) {
  const moving = !prefersReducedMotion();
  switch (operation.type) {
    case "combined":
      playSound(combinedSound, {
        delayMs: moving ? MERGE_CONTACT_MS : 0,
        variation: REPEATED_SOUND_VARIATION,
      });
      return;
    case "division-by-zero":
      playSound(repelledSound, { delayMs: moving ? REPEL_CONTACT_MS : 0 });
      return;
    case "card-missing":
    case "last-card":
      return;
  }
}

function playClearSound() {
  for (let note = 0; note < CLEAR_POUR_NOTE_COUNT; note += 1) {
    playSound(clearedPourSound, {
      delayMs: getClearPourNoteMs(note),
      playbackRate: 2 ** ((pourSemitones[note] ?? 0) / 12),
    });
  }
  playSound(clearedGoldSound, { delayMs: CLEAR_GOLD_START_MS });
}

export function useMake24SoundEffects(
  operation: Make24Operation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(make24Sounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, {
    // 動きを減らす設定では、仕上がった金の延べ棒をそのまま見せるので、その姿に仕上げの音だけを添える。
    playReducedMotionClearSound() {
      playSound(clearedGoldSound);
    },
  });
}
