import clearChordSoundUrl from "@/games/fleet-puzzle/assets/sounds/clear-chord.flac";
import clearStepSoundUrl from "@/games/fleet-puzzle/assets/sounds/clear-step.flac";
import clueRefusedSoundUrl from "@/games/fleet-puzzle/assets/sounds/clue-refused.flac";
import emptiedSoundUrl from "@/games/fleet-puzzle/assets/sounds/emptied.flac";
import givenPressedSoundUrl from "@/games/fleet-puzzle/assets/sounds/given-pressed.flac";
import shipPlacedSoundUrl from "@/games/fleet-puzzle/assets/sounds/ship-placed.flac";
import waterPlacedSoundUrl from "@/games/fleet-puzzle/assets/sounds/water-placed.flac";
import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import {
  getClearFinishOffsetMs,
  getClearStepOffsetMs,
} from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { CLEAR_STEP_PEAK_MS } from "@/games/fleet-puzzle/ui/board/clear/FleetPuzzleClearAnimation";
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
  "ship-placed": defineSoundEffect(shipPlacedSoundUrl),
  "water-placed": defineSoundEffect(waterPlacedSoundUrl),
  emptied: defineSoundEffect(emptiedSoundUrl),
  "line-filled": defineSoundEffect(waterPlacedSoundUrl),
  "line-rejected": defineSoundEffect(clueRefusedSoundUrl),
  "given-pressed": defineSoundEffect(givenPressedSoundUrl),
} as const satisfies Record<FleetPuzzleOperation["type"], SoundEffect>;

const clearStepSound = defineSoundEffect(clearStepSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const fleetPuzzleSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  clearStepSound,
  clearChordSound,
];

/** 速くなぞったときに音が重なって大きくならない間隔。 */
const STROKE_SOUND_INTERVAL_MS = 80;

/** まとめて入った海の滴。マスの数だけ鳴らすと大きくなり過ぎるので、多いほど粒を足し、後の粒ほど弱める。 */
const filledWaterDrops = [
  { minimumCellCount: 1, delayMs: 0, volume: 1 },
  { minimumCellCount: 3, delayMs: 28, volume: 0.7 },
  { minimumCellCount: 6, delayMs: 56, volume: 0.5 },
] as const;

/** ファ・ソ・ラ・ドと上がり、仕上げのヘ長調の和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7] as const;

type StrokeSound = { type: FleetPuzzleOperation["type"]; playedAtMs: number };

let lastStrokeSound: StrokeSound | null = null;

/** 同じ状態を続けて塗る間は間隔を空け、その間に塗ったマスの音は後からも鳴らさない。 */
function claimStrokeSound(type: FleetPuzzleOperation["type"]): boolean {
  const now = performance.now();
  if (
    lastStrokeSound?.type === type &&
    now - lastStrokeSound.playedAtMs < STROKE_SOUND_INTERVAL_MS
  ) {
    return false;
  }
  lastStrokeSound = { type, playedAtMs: now };
  return true;
}

function playOperationSound(operation: FleetPuzzleOperation) {
  const sound = operationSounds[operation.type];
  switch (operation.type) {
    case "line-filled":
      for (const { minimumCellCount, delayMs, volume } of filledWaterDrops) {
        if (operation.cellIndices.length >= minimumCellCount) {
          playSound(sound, {
            delayMs,
            volume,
            variation: REPEATED_SOUND_VARIATION,
          });
        }
      }
      return;
    case "line-rejected":
    case "given-pressed":
      playSound(sound);
      return;
    default:
      if (claimStrokeSound(operation.type)) {
        playSound(sound, { variation: REPEATED_SOUND_VARIATION });
      }
  }
}

function playClearChord(delayMs: number) {
  playSound(clearChordSound, { delayMs });
}

export function useFleetPuzzleSoundEffects(
  operation: FleetPuzzleOperation | null,
  progress: GameProgress,
  clearStepCount: number,
) {
  usePrepareSoundEffects(fleetPuzzleSounds);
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
      // 動きを減らす設定でも、空白の無くなった海を見せて待つので、その姿に和音だけを添える。
      playReducedMotionClearSound() {
        playClearChord(0);
      },
    },
  );
}
