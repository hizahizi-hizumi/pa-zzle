import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearedChordSoundUrl from "@/games/tangram/assets/sounds/cleared-chord.flac";
import clearedStepSoundUrl from "@/games/tangram/assets/sounds/cleared-step.flac";
import pieceFlippedSoundUrl from "@/games/tangram/assets/sounds/piece-flipped.flac";
import piecePlacedSoundUrl from "@/games/tangram/assets/sounds/piece-placed.flac";
import pieceReturnedSoundUrl from "@/games/tangram/assets/sounds/piece-returned.flac";
import pieceTurnedSoundUrl from "@/games/tangram/assets/sounds/piece-turned.flac";
import placementRejectedSoundUrl from "@/games/tangram/assets/sounds/placement-rejected.flac";
import type { TangramOperation } from "@/games/tangram/play/operation";
import {
  type TangramPieceKind,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";
import {
  CLEAR_CHORD_OFFSET_MS,
  getClearLightPeakMs,
} from "@/games/tangram/ui/board/clear/clear-timing";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";

const operationSounds = {
  turned: defineSoundEffect(pieceTurnedSoundUrl),
  flipped: defineSoundEffect(pieceFlippedSoundUrl),
  placed: defineSoundEffect(piecePlacedSoundUrl),
  returned: defineSoundEffect(pieceReturnedSoundUrl),
  rejected: defineSoundEffect(placementRejectedSoundUrl),
} as const satisfies Record<TangramOperation["type"], SoundEffect>;

const clearedStepSound = defineSoundEffect(clearedStepSoundUrl);
const clearedChordSound = defineSoundEffect(clearedChordSoundUrl);

const tangramSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearedStepSound,
  clearedChordSound,
];

/** 大きいピースほど、置く音を低く長くする。 */
const placedPlaybackRates: Record<TangramPieceKind, number> = {
  "large-triangle": 0.9,
  "medium-triangle": 1,
  parallelogram: 1,
  square: 1,
  "small-triangle": 1.1,
};

/** 光る順の、`cleared-step` の元の高さからの半音の数。響きのレ・ラ・ミへ向けて上がる。 */
const clearStepSemitones = [0, 2, 4, 7, 9, 12, 14] as const;

function playOperationSound({ type, pieceIndex }: TangramOperation) {
  playSound(operationSounds[type], {
    variation: REPEATED_SOUND_VARIATION,
    playbackRate:
      type === "placed" ? placedPlaybackRates[tangramPieces[pieceIndex]!] : 1,
  });
}

function playClearSound() {
  clearStepSemitones.forEach((semitones, order) => {
    playSound(clearedStepSound, {
      delayMs: getClearLightPeakMs(order),
      playbackRate: 2 ** (semitones / 12),
    });
  });
  playSound(clearedChordSound, { delayMs: CLEAR_CHORD_OFFSET_MS });
}

/** 光らせずに埋まった影を見せるので、順にはじく音は鳴らさない。 */
function playReducedMotionClearSound() {
  playSound(clearedChordSound);
}

export function useTangramSoundEffects(
  operation: TangramOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(tangramSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(progress, playClearSound, { playReducedMotionClearSound });
}
