import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearChordSoundUrl from "@/games/tents/assets/sounds/clear-chord.flac";
import clearStepSoundUrl from "@/games/tents/assets/sounds/clear-step.flac";
import emptiedSoundUrl from "@/games/tents/assets/sounds/emptied.flac";
import grassGrownSoundUrl from "@/games/tents/assets/sounds/grass-grown.flac";
import tentPitchedSoundUrl from "@/games/tents/assets/sounds/tent-pitched.flac";
import type { TentsOperation } from "@/games/tents/play/use-tents-play";
import {
  getClearFinishOffsetMs,
  getClearStepPeakMs,
} from "@/games/tents/ui/board/clear/clear-timing";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const operationSounds = {
  "tent-pitched": defineSoundEffect(tentPitchedSoundUrl),
  "grass-grown": defineSoundEffect(grassGrownSoundUrl),
  emptied: defineSoundEffect(emptiedSoundUrl),
} as const satisfies Record<TentsOperation["type"], SoundEffect>;

const clearStepSound = defineSoundEffect(clearStepSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const tentsSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearStepSound,
  clearChordSound,
];

/** ド・レ・ミ・ソ・ラと上がり、仕上げの和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7, 9] as const;

function playOperationSound(operation: TentsOperation) {
  playSound(operationSounds[operation.type], {
    variation: REPEATED_SOUND_VARIATION,
  });
}

function playClearChord(delayMs: number) {
  playSound(clearChordSound, { delayMs });
}

export function useTentsSoundEffects(
  operation: TentsOperation | null,
  progress: GameProgress,
  clearStepCount: number,
) {
  usePrepareSoundEffects(tentsSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      for (let step = 0; step < clearStepCount; step += 1) {
        playSound(clearStepSound, {
          delayMs: getClearStepPeakMs(step),
          playbackRate: 2 ** ((clearStepSemitones[step] ?? 0) / 12),
        });
      }
      playClearChord(getClearFinishOffsetMs(clearStepCount));
    },
    {
      // 動きを減らす設定では、灯りのともった盤面をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playClearChord(0);
      },
    },
  );
}
