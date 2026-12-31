import clearedChimeSoundUrl from "@/games/packing-puzzle/assets/sounds/cleared-chime.flac";
import piecePlacedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-placed.flac";
import pieceRemovedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-removed.flac";
import pieceTurnedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-turned.flac";
import placementRejectedSoundUrl from "@/games/packing-puzzle/assets/sounds/placement-rejected.flac";
import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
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
import { prefersReducedMotion } from "@/lib/motion";

const operationSounds = {
  turned: defineSoundEffect(pieceTurnedSoundUrl),
  placed: defineSoundEffect(piecePlacedSoundUrl),
  returned: defineSoundEffect(pieceRemovedSoundUrl),
  rejected: defineSoundEffect(placementRejectedSoundUrl),
} as const satisfies Record<PackingPuzzleOperation["type"], SoundEffect>;

const clearedChimeSound = defineSoundEffect(clearedChimeSoundUrl);

const packingPuzzleSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearedChimeSound,
];

function playOperationSound(operation: PackingPuzzleOperation) {
  // 形の変わらないピースは、動きを減らす設定では、押しても見た目が変わらない。
  if (
    operation.type === "turned" &&
    !operation.reshaped &&
    prefersReducedMotion()
  ) {
    return;
  }
  playSound(operationSounds[operation.type], {
    variation: REPEATED_SOUND_VARIATION,
  });
}

function playReducedMotionClearSound() {
  playSound(clearedChimeSound);
}

export function usePackingPuzzleSoundEffects(
  operation: PackingPuzzleOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(packingPuzzleSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedChimeSound, { delayMs: CLEAR_LEAD_MS });
    },
    { playReducedMotionClearSound },
  );
}
