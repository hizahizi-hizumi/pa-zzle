import bulbLitSoundUrl from "@/games/light-up/assets/sounds/bulb-lit.flac";
import clearSoundUrl from "@/games/light-up/assets/sounds/clear-chord.flac";
import emptiedSoundUrl from "@/games/light-up/assets/sounds/emptied.flac";
import markPlacedSoundUrl from "@/games/light-up/assets/sounds/mark-placed.flac";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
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

const operationSounds = {
  "bulb-lit": defineSoundEffect(bulbLitSoundUrl),
  "mark-placed": defineSoundEffect(markPlacedSoundUrl),
  emptied: defineSoundEffect(emptiedSoundUrl),
} as const satisfies Record<LightUpOperation["type"], SoundEffect>;

const clearSound = defineSoundEffect(clearSoundUrl);

const lightUpSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearSound,
];

function playOperationSound(operation: LightUpOperation) {
  playSound(operationSounds[operation.type], {
    variation: REPEATED_SOUND_VARIATION,
  });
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
      playSound(clearSound, { delayMs: CLEAR_LEAD_MS });
    },
    {
      playReducedMotionClearSound() {
        playSound(clearSound);
      },
    },
  );
}
