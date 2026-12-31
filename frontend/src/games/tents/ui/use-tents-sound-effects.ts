import type { GameProgress } from "@/games/play";
import { CLEAR_LEAD_MS } from "@/games/play-motion";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearSoundUrl from "@/games/tents/assets/sounds/clear-chord.flac";
import emptiedSoundUrl from "@/games/tents/assets/sounds/emptied.flac";
import grassGrownSoundUrl from "@/games/tents/assets/sounds/grass-grown.flac";
import tentPitchedSoundUrl from "@/games/tents/assets/sounds/tent-pitched.flac";
import treeRustledSoundUrl from "@/games/tents/assets/sounds/tree-rustled.flac";
import type { TentsOperation } from "@/games/tents/play/use-tents-play";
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

const treeRustledSound = defineSoundEffect(treeRustledSoundUrl);
const clearSound = defineSoundEffect(clearSoundUrl);

const tentsSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  treeRustledSound,
  clearSound,
];

function playOperationSound(operation: TentsOperation) {
  playSound(operationSounds[operation.type], {
    variation: REPEATED_SOUND_VARIATION,
  });
}

/** 何も置けない木を押したことを、木の動きに添えて返す。 */
export function playTreeRustleSound() {
  playSound(treeRustledSound, { variation: REPEATED_SOUND_VARIATION });
}

export function useTentsSoundEffects(
  operation: TentsOperation | null,
  progress: GameProgress,
): void {
  usePrepareSoundEffects(tentsSounds);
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
