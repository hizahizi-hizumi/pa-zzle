import { useCallback, useEffect, useRef } from "react";

import clearChordSoundUrl from "@/games/pipe-puzzle/assets/sounds/clear-chord.flac";
import pipeBlockedSoundUrl from "@/games/pipe-puzzle/assets/sounds/pipe-blocked.flac";
import pipeLockedSoundUrl from "@/games/pipe-puzzle/assets/sounds/pipe-locked.flac";
import pipeTurnedSoundUrl from "@/games/pipe-puzzle/assets/sounds/pipe-turned.flac";
import pipeUnlockedSoundUrl from "@/games/pipe-puzzle/assets/sounds/pipe-unlocked.flac";
import waterDropSoundUrl from "@/games/pipe-puzzle/assets/sounds/water-drop.flac";
import type {
  PipePuzzleOperation,
  PipePuzzleOperationKind,
} from "@/games/pipe-puzzle/play/operation";
import {
  PIPE_TURN_MS,
  WATER_FLOW_MS,
} from "@/games/pipe-puzzle/ui/board/pipe-timing";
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

// 水が広がったか切れたか、パイプの種類や向きでは音を変えない。変えると、当てにならない正解の知らせになる。
const operationSounds = {
  turned: defineSoundEffect(pipeTurnedSoundUrl),
  locked: defineSoundEffect(pipeLockedSoundUrl),
  unlocked: defineSoundEffect(pipeUnlockedSoundUrl),
  blocked: defineSoundEffect(pipeBlockedSoundUrl),
} as const satisfies Record<PipePuzzleOperationKind, SoundEffect>;

const waterDropSound = defineSoundEffect(waterDropSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const pipePuzzleSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  waterDropSound,
  clearChordSound,
];

/** 水が流れる間に、仕上げの和音の音をたどって上がる。 */
const waterDropSemitones = [0, 4, 7, 12] as const;

function playOperationSound({ kind }: PipePuzzleOperation) {
  playSound(operationSounds[kind], { variation: REPEATED_SOUND_VARIATION });
}

/** 動きを減らす設定でも、水の流れきった線を見せるので、その姿に和音だけを添える。 */
function playReducedMotionClearSound() {
  playSound(clearChordSound);
}

export function usePipePuzzleSoundEffects(
  operation: PipePuzzleOperation | null,
  progress: GameProgress,
): {
  /** 完成の演出を飛ばしたとき、まだ鳴っていない水滴を止め、仕上げの和音をすぐ鳴らす。 */
  skipClearSound: () => void;
} {
  // 飛ばしたときに取り消せるよう、音の側で先に予約せず、鳴らす時刻まで待つ。
  const waitingClearSoundsRef = useRef<readonly number[]>([]);
  const cancelClearSounds = useCallback(function cancelWaitingSounds() {
    for (const timer of waitingClearSoundsRef.current) {
      window.clearTimeout(timer);
    }
    waitingClearSoundsRef.current = [];
  }, []);
  useEffect(() => cancelClearSounds, [cancelClearSounds]);

  usePrepareSoundEffects(pipePuzzleSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    /** 線が流れ始めるときから、いちばん遠い行き止まりに届くときまでに合わせる。 */
    function playClearSound() {
      waitingClearSoundsRef.current = [
        ...waterDropSemitones.map((semitones, index) =>
          window.setTimeout(
            function playWaterDrop() {
              playSound(waterDropSound, {
                playbackRate: 2 ** (semitones / 12),
              });
            },
            PIPE_TURN_MS + (WATER_FLOW_MS * index) / waterDropSemitones.length,
          ),
        ),
        window.setTimeout(function playChord() {
          waitingClearSoundsRef.current = [];
          playSound(clearChordSound);
        }, PIPE_TURN_MS + WATER_FLOW_MS),
      ];
    },
    { playReducedMotionClearSound },
  );

  const skipClearSound = useCallback(
    function playChordAtOnce() {
      if (waitingClearSoundsRef.current.length === 0) {
        return;
      }
      cancelClearSounds();
      playSound(clearChordSound);
    },
    [cancelClearSounds],
  );
  return { skipClearSound };
}
