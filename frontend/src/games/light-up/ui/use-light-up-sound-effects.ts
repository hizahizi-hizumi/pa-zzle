import bulbLitSoundUrl from "@/games/light-up/assets/sounds/bulb-lit.flac";
import clearChordSoundUrl from "@/games/light-up/assets/sounds/clear-chord.flac";
import clearStepSoundUrl from "@/games/light-up/assets/sounds/clear-step.flac";
import emptiedSoundUrl from "@/games/light-up/assets/sounds/emptied.flac";
import markPlacedSoundUrl from "@/games/light-up/assets/sounds/mark-placed.flac";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  RULE_CLEAR_END_MS,
  RULE_CLEAR_LEAD_MS,
  RULE_CLEAR_MS,
} from "@/games/rule-motion";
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

/** 完成の境目が盤を通る間に、ド・レ・ミ・ソ・ラと上がり、仕上げの和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7, 9] as const;

function playOperationSound(operation: LightUpOperation) {
  playSound(operationSounds[operation.type], {
    variation: REPEATED_SOUND_VARIATION,
  });
}

function playClearChord(delayMs: number) {
  playSound(clearChordSound, { delayMs });
}

export function useLightUpSoundEffects(
  operation: LightUpOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(lightUpSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      for (const [step, semitones] of clearStepSemitones.entries()) {
        playSound(clearStepSound, {
          delayMs:
            RULE_CLEAR_LEAD_MS +
            (step * RULE_CLEAR_MS) / clearStepSemitones.length,
          playbackRate: 2 ** (semitones / 12),
        });
      }
      playClearChord(RULE_CLEAR_END_MS);
    },
    {
      // 動きを減らす設定では、映し終えた盤面をそのまま見せるので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playClearChord(0);
      },
    },
  );
}
