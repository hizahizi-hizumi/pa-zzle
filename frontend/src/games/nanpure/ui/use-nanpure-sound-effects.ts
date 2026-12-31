import clearedChordSoundUrl from "@/games/nanpure/assets/sounds/cleared-chord.flac";
import digitEnteredSoundUrl from "@/games/nanpure/assets/sounds/digit-entered.flac";
import mistakeEnteredSoundUrl from "@/games/nanpure/assets/sounds/mistake-entered.flac";
import noteAddedSoundUrl from "@/games/nanpure/assets/sounds/note-added.flac";
import noteRemovedSoundUrl from "@/games/nanpure/assets/sounds/note-removed.flac";
import type { NanpureOperation } from "@/games/nanpure/play/use-nanpure-play";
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

const digitEnteredSound = defineSoundEffect(digitEnteredSoundUrl);

const mistakeEnteredSound = defineSoundEffect(mistakeEnteredSoundUrl);

const noteAddedSound = defineSoundEffect(noteAddedSoundUrl);

const noteRemovedSound = defineSoundEffect(noteRemovedSoundUrl);

const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const nanpureSounds: readonly SoundEffect[] = [
  digitEnteredSound,
  mistakeEnteredSound,
  noteAddedSound,
  noteRemovedSound,
  clearedChordSound,
];

function playOperationSound(operation: NanpureOperation) {
  switch (operation.type) {
    case "digit-entered":
      playSound(digitEnteredSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "mistake-entered":
      playSound(mistakeEnteredSound);
      return;
    case "note-added":
      playSound(noteAddedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "note-removed":
      playSound(noteRemovedSound, { variation: REPEATED_SOUND_VARIATION });
      return;
  }
}

export function useNanpureSoundEffects(
  operation: NanpureOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(nanpureSounds);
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
