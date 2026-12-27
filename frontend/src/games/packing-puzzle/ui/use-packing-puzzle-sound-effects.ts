import clearedChimeSoundUrl from "@/games/packing-puzzle/assets/sounds/cleared-chime.flac";
import piecePlacedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-placed.flac";
import pieceRemovedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-removed.flac";
import pieceTurnedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-turned.flac";
import placementRejectedSoundUrl from "@/games/packing-puzzle/assets/sounds/placement-rejected.flac";
import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import { CLEAR_CHIME_OFFSET_MS } from "@/games/packing-puzzle/ui/board/clear/clear-timing";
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
  // 形の変わらないピースを回す動きは、動きを減らす設定では見えない。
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

function playClearSound() {
  playSound(clearedChimeSound, { delayMs: CLEAR_CHIME_OFFSET_MS });
}

/** 光が届くのを待たずに、盤が埋まったときに鳴らす。 */
function playReducedMotionClearSound() {
  playSound(clearedChimeSound);
}

export function usePackingPuzzleSoundEffects(
  operation: PackingPuzzleOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(packingPuzzleSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, {
    playReducedMotionClearSound,
  });
}
