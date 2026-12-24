import clearedChimeSoundUrl from "@/games/packing-puzzle/assets/sounds/cleared-chime.flac";
import clearedLidSoundUrl from "@/games/packing-puzzle/assets/sounds/cleared-lid.flac";
import piecePlacedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-placed.flac";
import pieceRemovedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-removed.flac";
import pieceTurnedSoundUrl from "@/games/packing-puzzle/assets/sounds/piece-turned.flac";
import placementRejectedSoundUrl from "@/games/packing-puzzle/assets/sounds/placement-rejected.flac";
import type { PackingPuzzleOperation } from "@/games/packing-puzzle/play/operation";
import {
  FILLED_TIN_HOLD_MS,
  LID_SEATED_OFFSET_MS,
} from "@/games/packing-puzzle/ui/board/clear/clear-timing";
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

const clearedLidSound = defineSoundEffect(clearedLidSoundUrl);
const clearedChimeSound = defineSoundEffect(clearedChimeSoundUrl);

const packingPuzzleSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearedLidSound,
  clearedChimeSound,
];

/** 蓋の当たりが収まってから余韻を立ち上げる。 */
const CHIME_AFTER_LID_MS = 90;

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

export function usePackingPuzzleSoundEffects(
  operation: PackingPuzzleOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(packingPuzzleSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSound() {
      playSound(clearedLidSound, { delayMs: LID_SEATED_OFFSET_MS });
      playSound(clearedChimeSound, {
        delayMs: LID_SEATED_OFFSET_MS + CHIME_AFTER_LID_MS,
      });
    },
    {
      // 動きを減らす設定では、蓋は動かずに閉まった姿へ替わるので、その時に余韻だけを添える。
      playReducedMotionClearSound() {
        playSound(clearedChimeSound, { delayMs: FILLED_TIN_HOLD_MS });
      },
    },
  );
}
