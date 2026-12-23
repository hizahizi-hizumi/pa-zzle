import { useCallback, useEffect, useRef } from "react";

import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import clearChordSoundUrl from "@/games/tents/assets/sounds/clear-chord.flac";
import clearStepSoundUrl from "@/games/tents/assets/sounds/clear-step.flac";
import emptiedSoundUrl from "@/games/tents/assets/sounds/emptied.flac";
import grassGrownSoundUrl from "@/games/tents/assets/sounds/grass-grown.flac";
import tentPitchedSoundUrl from "@/games/tents/assets/sounds/tent-pitched.flac";
import treeRustledSoundUrl from "@/games/tents/assets/sounds/tree-rustled.flac";
import type { TentsOperation } from "@/games/tents/play/use-tents-play";
import { getTentsClearStepCount } from "@/games/tents/ui/board/clear/clear-steps";
import {
  getClearFinishOffsetMs,
  getClearStepPeakMs,
  NIGHT_OFFSET_MS,
} from "@/games/tents/ui/board/clear/clear-timing";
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
const clearStepSound = defineSoundEffect(clearStepSoundUrl);
const clearChordSound = defineSoundEffect(clearChordSoundUrl);

const tentsSounds: readonly SoundEffect[] = [
  ...Object.values(operationSounds),
  treeRustledSound,
  clearStepSound,
  clearChordSound,
];

/** ド・レ・ミ・ソ・ラと上がり、仕上げの和音へつなぐ。 */
const clearStepSemitones = [0, 2, 4, 7, 9] as const;

function playOperationSound(operation: TentsOperation) {
  playSound(operationSounds[operation.type], {
    variation: REPEATED_SOUND_VARIATION,
  });
}

/** 何も置けない木を押したことを、枝の揺れに添えて返す。 */
export function playTreeRustleSound() {
  playSound(treeRustledSound, { variation: REPEATED_SOUND_VARIATION });
}

function playClearChord() {
  playSound(clearChordSound);
}

/** 返す関数は、クリアの音のうち、まだ鳴らしていない段と和音を止める。 */
export function useTentsSoundEffects(
  operation: TentsOperation | null,
  progress: GameProgress,
  tentCount: number,
): () => void {
  const clearSoundTimersRef = useRef<number[]>([]);

  usePrepareSoundEffects(tentsSounds);
  useOperationSound(operation, playOperationSound);
  useClearSound(
    progress,
    // 演出を飛ばしたら残りを止められるよう、鳴らす時刻まで待ってから鳴らす。
    function playClearSound() {
      clearSoundTimersRef.current = [
        ...Array.from(
          { length: getTentsClearStepCount(tentCount) },
          (_, step) =>
            window.setTimeout(
              () =>
                playSound(clearStepSound, {
                  playbackRate: 2 ** ((clearStepSemitones[step] ?? 0) / 12),
                }),
              getClearStepPeakMs(step),
            ),
        ),
        window.setTimeout(playClearChord, getClearFinishOffsetMs(tentCount)),
      ];
    },
    {
      // 動きを減らす設定では、灯りを動かさずに見せるので、夜になった姿に和音だけを添える。
      playReducedMotionClearSound() {
        clearSoundTimersRef.current = [
          window.setTimeout(playClearChord, NIGHT_OFFSET_MS),
        ];
      },
    },
  );

  const stopClearSound = useCallback(() => {
    for (const timer of clearSoundTimersRef.current) {
      window.clearTimeout(timer);
    }
    clearSoundTimersRef.current = [];
  }, []);

  // 演出の途中で画面を離れたら、残りを鳴らさない。
  useEffect(() => stopClearSound, [stopClearSound]);

  return stopClearSound;
}
