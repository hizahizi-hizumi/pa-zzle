import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import pourDrop1SoundUrl from "@/games/water-sort/assets/sounds/pour-drop-1.flac";
import pourDrop2SoundUrl from "@/games/water-sort/assets/sounds/pour-drop-2.flac";
import pourDrop3SoundUrl from "@/games/water-sort/assets/sounds/pour-drop-3.flac";
import rackChimeSoundUrl from "@/games/water-sort/assets/sounds/rack-chime.flac";
import stopperPopSoundUrl from "@/games/water-sort/assets/sounds/stopper-pop.flac";
import tubeLiftSoundUrl from "@/games/water-sort/assets/sounds/tube-lift.flac";
import tubeRattleSoundUrl from "@/games/water-sort/assets/sounds/tube-rattle.flac";
import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import {
  isCompleteWaterSortBottle,
  type WaterSortState,
} from "@/games/water-sort/puzzle/state";
import {
  CLEAR_FINALE_PUT_AWAY_STAGGER_MS,
  getClearFinaleGleamStartMs,
} from "@/games/water-sort/ui/board/clear-finale-timing";
import { getPouredSlotCount } from "@/games/water-sort/ui/board/pour/pour-animation";
import { getPourTiming } from "@/games/water-sort/ui/board/pour/pour-timing";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const pourDropSounds = [
  defineSoundEffect(pourDrop1SoundUrl),
  defineSoundEffect(pourDrop2SoundUrl),
  defineSoundEffect(pourDrop3SoundUrl),
] as const;
const stopperPopSound = defineSoundEffect(stopperPopSoundUrl);
const tubeLiftSound = defineSoundEffect(tubeLiftSoundUrl);
const tubeRattleSound = defineSoundEffect(tubeRattleSoundUrl);
const rackChimeSound = defineSoundEffect(rackChimeSoundUrl);

const waterSortSounds: readonly SoundEffect[] = [
  ...pourDropSounds,
  stopperPopSound,
  tubeLiftSound,
  tubeRattleSound,
  rackChimeSound,
];

function getPourSoundDelayMs(pourMs: number, reducedDelayMs: number): number {
  return prefersReducedMotion() ? reducedDelayMs : pourMs;
}

const pourDropSemitones = [0, 2, 4, 6] as const;

function getPourDropPlaybackRate(filledSlotCount: number): number {
  const semitones = pourDropSemitones[filledSlotCount - 1] ?? 0;
  return 2 ** (semitones / 12);
}

const STOPPER_POP_SEATED_OFFSET_MS = 45;

function playOperationSound(operation: WaterSortOperation) {
  switch (operation.type) {
    case "invalid":
      playSound(tubeRattleSound, { variation: REPEATED_SOUND_VARIATION });
      return;
    case "poured": {
      const timing = getPourTiming(getPouredSlotCount(operation));
      const destination =
        operation.stateAfter[operation.destinationBottleIndex] ?? [];
      const pourDropSound =
        pourDropSounds[operation.id % pourDropSounds.length] ??
        pourDropSounds[0];
      playSound(pourDropSound, {
        delayMs: getPourSoundDelayMs(timing.landStartMs, 60),
        variation: REPEATED_SOUND_VARIATION,
        playbackRate: getPourDropPlaybackRate(destination.length),
      });
      if (isCompleteWaterSortBottle(destination)) {
        playSealSound(
          operation.stateAfter,
          getPourSoundDelayMs(
            timing.stopperSeatedMs - STOPPER_POP_SEATED_OFFSET_MS,
            480,
          ),
        );
      }
      return;
    }
    default:
      return;
  }
}

const sealSemitones = [0, 2, 4, 7, 9, 12] as const;

function getSealPlaybackRate(state: WaterSortState): number {
  const colorCount = new Set(state.flat()).size;
  const sealedCount = state.filter(isCompleteWaterSortBottle).length;
  const lastStep = sealSemitones.length - 1;
  const step =
    colorCount - 1 <= lastStep
      ? sealedCount - 1
      : Math.round(((sealedCount - 1) * lastStep) / (colorCount - 1));
  const semitones = sealSemitones[Math.min(lastStep, Math.max(0, step))] ?? 0;
  return 2 ** (semitones / 12);
}

function playSealSound(stateAfter: WaterSortState, delayMs: number) {
  playSound(stopperPopSound, {
    delayMs,
    playbackRate: getSealPlaybackRate(stateAfter),
  });
}

function playClearSound(clearingOperation: WaterSortOperation | null) {
  const isPoured = clearingOperation?.type === "poured";
  const emptyCount = isPoured
    ? clearingOperation.stateAfter.filter((contents) => contents.length === 0)
        .length
    : 0;
  const pourDurationMs = isPoured
    ? getPourTiming(getPouredSlotCount(clearingOperation)).durationMs
    : 0;
  for (let index = 0; index < emptyCount; index += 1) {
    playSound(tubeLiftSound, {
      delayMs: pourDurationMs + index * CLEAR_FINALE_PUT_AWAY_STAGGER_MS,
      volume: 0.55,
      playbackRate: 1 + index * 0.04,
    });
  }
  playSound(rackChimeSound, {
    delayMs: pourDurationMs + getClearFinaleGleamStartMs(emptyCount),
  });
}

function playReducedMotionClearSound() {
  playSound(rackChimeSound, { delayMs: 500 });
}

export function useWaterSortSoundEffects(
  operation: WaterSortOperation | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(waterSortSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    function playClearSoundOfClearingMove() {
      playClearSound(operation);
    },
    { playReducedMotionClearSound },
  );
}

export const _private = { getPourDropPlaybackRate, getSealPlaybackRate };
