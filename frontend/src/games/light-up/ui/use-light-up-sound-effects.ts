import bulbLitSoundUrl from "@/games/light-up/assets/sounds/bulb-lit.flac";
import clearChordSoundUrl from "@/games/light-up/assets/sounds/clear-chord.flac";
import clearStepSoundUrl from "@/games/light-up/assets/sounds/clear-step.flac";
import emptiedSoundUrl from "@/games/light-up/assets/sounds/emptied.flac";
import markPlacedSoundUrl from "@/games/light-up/assets/sounds/mark-placed.flac";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import {
  CLEAR_STEP_PEAK_MS,
  getClearFinishOffsetMs,
  getClearStepOffsetMs,
} from "@/games/light-up/ui/board/clear/LightUpClearAnimation";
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

const operationSounds = {
  "bulb-lit": defineSoundEffect(bulbLitSoundUrl),
  "mark-placed": defineSoundEffect(markPlacedSoundUrl),
  emptied: defineSoundEffect(emptiedSoundUrl),
} as const satisfies Record<LightUpOperation["type"], SoundEffect>;

const clearStepSound = defineSoundEffect(clearStepSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const lightUpSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearStepSound,
  clearChordSound,
];

/** 段ごとに上げる高さ（半音）。ド・レ・ミ・ソ・ラと上がり、仕上げの和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7, 9] as const;

function playOperationSound(operation: LightUpOperation) {
  playSound(operationSounds[operation.type], {
    variation: REPEATED_SOUND_VARIATION,
  });
}

function playClearChord(delayMs: number) {
  playSound(clearChordSound, { delayMs });
}

/**
 * 盤面操作の音と、完成演出に合わせたクリアの音を鳴らす。
 * 照らし合う・多すぎる・ちょうどの知らせ、柱のタップ、待った・盤面を戻すには鳴らさない。照らした量で音を変えない。
 */
export function useLightUpSoundEffects(
  operation: LightUpOperation | null,
  progress: GameProgress,
  clearStepCount: number,
) {
  usePrepareSoundEffects(lightUpSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      for (let step = 0; step < clearStepCount; step += 1) {
        playSound(clearStepSound, {
          delayMs: getClearStepOffsetMs(step) + CLEAR_STEP_PEAK_MS,
          playbackRate: 2 ** ((clearStepSemitones[step] ?? 0) / 12),
        });
      }
      playClearChord(getClearFinishOffsetMs(clearStepCount));
    },
    {
      // 動きを減らす設定では、照らし終えた盤面をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playClearChord(0);
      },
    },
  );
}
